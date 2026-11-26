import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjudicateSafetyCapPosition,
  canAddLiveMatch,
  collectRoundPendingPairingsForBatch,
  isOfficialGameRecord,
  reconcileLiveMatchWorldState,
  syncLivePauseStatus,
} from './liveMatchState';
import { createDefaultUniverse } from '../simulation/universe';
import { GameRecord, LiveMatchState } from '../types/chess';

test('reconcileLiveMatchWorldState restores orphaned Live pairings and heals pairings with saved games', () => {
  const world = createDefaultUniverse('Live Reconcile Test', 404);
  const tour = world.tournaments[0];
  const p0 = tour.rounds[0].pairings[0];
  const p1 = tour.rounds[0].pairings[1];
  const p2 = tour.rounds[0].pairings[2];

  // p0 is orphaned Live (no LiveMatchState and no GameRecord)
  // p1 is Live in tournament AND has a matching finished GameRecord
  // p2 is Live AND tracked in activeLiveMatches
  const healedGame: GameRecord = {
    id: 'g_healed_1',
    tournamentId: tour.id,
    tournamentName: tour.name,
    roundNumber: 1,
    season: 1,
    boardNumber: p1.boardNumber,
    whiteId: p1.whiteId,
    blackId: p1.blackId,
    whiteTeamId: null,
    blackTeamId: null,
    whiteRatingBefore: 2400,
    blackRatingBefore: 2350,
    whiteRatingDelta: 6,
    blackRatingDelta: -6,
    result: '1-0',
    termination: 'Checkmate',
    timeControl: tour.timeControl,
    eco: 'C50',
    openingName: 'Italian Game',
    moves: [],
    pgn: '1. e4 e5 1-0',
    initialFen: '',
    finalFen: '',
    plyCount: 30,
    durationSeconds: 180,
    playedAt: Date.now(),
  };

  const trackedLive: LiveMatchState = {
    pairingId: p2.id,
    tournamentId: tour.id,
    tournamentName: tour.name,
    roundNumber: 1,
    boardNumber: p2.boardNumber,
    whiteId: p2.whiteId,
    blackId: p2.blackId,
    whiteTeamId: null,
    blackTeamId: null,
    timeControl: tour.timeControl,
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: [],
    whiteClockMs: 600000,
    blackClockMs: 600000,
    evalCp: 0,
    openingEco: 'A00',
    openingName: 'Starting Position',
    thinkingSide: 'w',
    thinkingNote: 'Thinking...',
    status: 'Active',
  };

  world.games = [healedGame];
  world.activeLiveMatches = [trackedLive];
  tour.rounds[0].pairings[0] = { ...p0, status: 'Live' };
  tour.rounds[0].pairings[1] = { ...p1, status: 'Live' };
  tour.rounds[0].pairings[2] = { ...p2, status: 'Live' };

  const reconciled = reconcileLiveMatchWorldState(world);
  const nextPairings = reconciled.tournaments[0].rounds[0].pairings;

  assert.equal(nextPairings[0].status, 'Pending');
  assert.equal(nextPairings[1].status, 'Completed');
  assert.equal(nextPairings[1].gameId, 'g_healed_1');
  assert.equal(nextPairings[1].result, '1-0');
  assert.equal(nextPairings[2].status, 'Live');
});

test('canAddLiveMatch enforces maxConcurrentGames without dropping running boards and syncs Pause status', () => {
  const baseLive = (id: string, status: LiveMatchState['status'] = 'Active'): LiveMatchState => ({
    pairingId: id,
    tournamentId: 't1',
    tournamentName: 'T1',
    roundNumber: 1,
    boardNumber: 1,
    whiteId: 'w1',
    blackId: 'b1',
    whiteTeamId: null,
    blackTeamId: null,
    timeControl: { category: 'Rapid', initialSeconds: 900, incrementSeconds: 10, label: '15+10' },
    fen: 'start',
    moves: [],
    whiteClockMs: 900000,
    blackClockMs: 900000,
    evalCp: 0,
    openingEco: 'A00',
    openingName: 'Opening',
    thinkingSide: 'w',
    thinkingNote: 'Note',
    status,
  });

  const running = [baseLive('p1'), baseLive('p2')];
  assert.equal(canAddLiveMatch(running, 'p1', 2).alreadyExists, true);
  assert.equal(canAddLiveMatch(running, 'p3', 2).allowed, false);
  assert.equal(canAddLiveMatch([...running, baseLive('p_done', 'Finished')], 'p3', 3).allowed, true);

  const paused = syncLivePauseStatus([...running, baseLive('p_done', 'Finished')], true);
  assert.equal(paused[0].status, 'Paused');
  assert.equal(paused[2].status, 'Finished');

  const resumed = syncLivePauseStatus(paused, false);
  assert.equal(resumed[0].status, 'Active');
});

test('collectRoundPendingPairingsForBatch skips only actively running live boards', () => {
  const world = createDefaultUniverse('Batch Filter Test', 505);
  const tour = world.tournaments[0];
  const activeBoard = tour.rounds[0].pairings[0];
  tour.rounds[0].pairings[0] = { ...activeBoard, status: 'Live' };

  const liveMatch: LiveMatchState = {
    pairingId: activeBoard.id,
    tournamentId: tour.id,
    tournamentName: tour.name,
    roundNumber: 1,
    boardNumber: 1,
    whiteId: activeBoard.whiteId,
    blackId: activeBoard.blackId,
    whiteTeamId: null,
    blackTeamId: null,
    timeControl: tour.timeControl,
    fen: 'start',
    moves: [],
    whiteClockMs: 1000,
    blackClockMs: 1000,
    evalCp: 0,
    openingEco: 'A00',
    openingName: 'Open',
    thinkingSide: 'w',
    thinkingNote: 'Running',
    status: 'Active',
  };

  const { pendingPairings, skippedLiveCount } = collectRoundPendingPairingsForBatch(tour, [liveMatch]);
  assert.equal(skippedLiveCount, 1);
  assert.equal(pendingPairings.length, tour.rounds[0].pairings.length - 1);
});

test('adjudicateSafetyCapPosition and isOfficialGameRecord separate * system cap games accurately', () => {
  assert.equal(adjudicateSafetyCapPosition(220), '1-0');
  assert.equal(adjudicateSafetyCapPosition(-180), '0-1');
  assert.equal(adjudicateSafetyCapPosition(40), '1/2-1/2');

  const safetyRecord: GameRecord = {
    id: 'g_cap',
    tournamentId: 't1',
    tournamentName: 'Test',
    roundNumber: 1,
    season: 1,
    boardNumber: 1,
    whiteId: 'w',
    blackId: 'b',
    whiteTeamId: null,
    blackTeamId: null,
    whiteRatingBefore: 2400,
    blackRatingBefore: 2400,
    whiteRatingDelta: 0,
    blackRatingDelta: 0,
    result: '*',
    termination: 'System Safety Limit',
    isSystemSafetyCapped: true,
    excludedFromOfficialStats: true,
    timeControl: { category: 'Rapid', initialSeconds: 900, incrementSeconds: 10, label: '15+10' },
    eco: 'A00',
    openingName: 'Open',
    moves: [],
    pgn: '',
    initialFen: '',
    finalFen: '',
    plyCount: 250,
    durationSeconds: 10,
    playedAt: Date.now(),
  };

  assert.equal(isOfficialGameRecord(safetyRecord), false);
});
