import test from 'node:test';
import assert from 'node:assert/strict';
import { playFullEngineGame } from '../engine/matchRunner';
import { applyMatchRatingUpdates, attachRatingDeltasToGame } from './ratings';
import { learnFromCompletedGame } from './adaptation';
import {
  createDefaultUniverse,
  deriveAllRivalries,
  deriveCareerStats,
  deriveHeadToHead,
  STANDARD_TIME_CONTROLS,
} from './universe';
import { exportWorldToJson, importWorldFromJson } from '../storage/db';
import { isTrueFinalRoundName, reconcileLiveMatchWorldState } from '../engine/liveMatchState';
import { GameRecord } from '../types/chess';

test('End-to-end AI games maintain 100% consistency across career stats, H2H, rivalries, and adaptation', () => {
  const world = createDefaultUniverse('Consistency World', 555);
  let pA = world.players[0];
  let pB = world.players[1];
  const games: GameRecord[] = [];

  for (let i = 1; i <= 3; i++) {
    const white = i % 2 === 1 ? pA : pB;
    const black = i % 2 === 1 ? pB : pA;
    const raw = playFullEngineGame({
      gameId: `g_cons_${i}`,
      tournamentId: world.tournaments[0].id,
      tournamentName: world.tournaments[0].name,
      roundNumber: i,
      season: 1,
      boardNumber: 1,
      white,
      black,
      timeControl: STANDARD_TIME_CONTROLS.blitz,
      performanceMode: 'battery-saver',
      seed: 1000 + i,
      maxPlies: 90,
      safetyCapPolicy: 'adjudicate',
    });

    const rUpd = applyMatchRatingUpdates({
      white,
      black,
      result: raw.result,
      category: 'Blitz',
      ratingSystem: 'Elo',
      gameId: raw.id,
      season: 1,
    });
    const finalized = attachRatingDeltasToGame(raw, rUpd.whiteDelta, rUpd.blackDelta);
    games.push(finalized);

    const wLearned = learnFromCompletedGame(rUpd.updatedWhite, rUpd.updatedBlack, finalized);
    const bLearned = learnFromCompletedGame(rUpd.updatedBlack, rUpd.updatedWhite, finalized);
    if (i % 2 === 1) {
      pA = wLearned;
      pB = bLearned;
    } else {
      pB = wLearned;
      pA = bLearned;
    }
  }

  // Duplicate game guard check
  const duplicated = [...games, games[0]];
  const statsA = deriveCareerStats(pA.id, duplicated, world.tournaments);
  const statsB = deriveCareerStats(pB.id, duplicated, world.tournaments);

  assert.equal(statsA.games, 3);
  assert.equal(statsB.games, 3);
  assert.equal(statsA.wins + statsA.draws + statsA.losses, 3);
  assert.equal(statsA.whiteGames + statsA.blackGames, 3);
  assert.equal(statsA.wins, statsB.losses);
  assert.equal(statsA.losses, statsB.wins);
  assert.equal(statsA.draws, statsB.draws);

  const h2h = deriveHeadToHead(pA, pB, duplicated);
  assert.ok(h2h);
  assert.equal(h2h.totalGames, 3);
  assert.equal(h2h.winsA, statsA.wins);
  assert.equal(h2h.winsB, statsB.wins);

  const rivalries = deriveAllRivalries([pA, pB], duplicated);
  assert.equal(rivalries.length, 1);
  assert.ok(rivalries[0].intensityScore > 0);

  // Adaptive memory check
  assert.equal(pA.memories[pB.id].gamesPlayed, 3);
  assert.equal(pB.memories[pA.id].gamesPlayed, 3);
  assert.ok(pA.memories[pB.id].prepLevel > 10);

  // Verify default System Safety Limit produces '*' and is excluded from career & H2H stats
  const capped = playFullEngineGame({
    gameId: 'g_safety_exclude_test',
    tournamentId: world.tournaments[0].id,
    tournamentName: world.tournaments[0].name,
    roundNumber: 4,
    season: 1,
    boardNumber: 1,
    white: pA,
    black: pB,
    timeControl: STANDARD_TIME_CONTROLS.blitz,
    performanceMode: 'battery-saver',
    seed: 9999,
    maxPlies: 8,
    safetyCapPolicy: 'exclude',
  });
  assert.equal(capped.result, '*');
  assert.equal(capped.termination, 'System Safety Limit');
  assert.equal(capped.excludedFromOfficialStats, true);
  assert.equal(deriveCareerStats(pA.id, [...games, capped], world.tournaments).games, 3);
  assert.equal(deriveHeadToHead(pA, pB, [...games, capped])?.totalGames, 3);

  // JSON Export/Import validation check
  const json = exportWorldToJson({ ...world, games });
  const reimported = importWorldFromJson(json);
  assert.equal(reimported.valid, true);
  assert.equal(reimported.world?.games.length, 3);
});

test('deriveHeadToHead never selects drawn games as landmark victory and Semifinal isFinalMatch flags are repaired', () => {
  const world = createDefaultUniverse('Rivalry Integrity World', 777);
  const pA = world.players[0];
  const pB = world.players[1];

  const baseGame = (id: string, result: GameRecord['result'], roundNumber: number, isFinalMatch: boolean): GameRecord => ({
    id,
    tournamentId: world.tournaments[0].id,
    tournamentName: world.tournaments[0].name,
    season: 1,
    roundNumber,
    boardNumber: 1,
    whiteId: pA.id,
    blackId: pB.id,
    whiteName: pA.name,
    blackName: pB.name,
    whiteTeamId: null,
    blackTeamId: null,
    whiteRatingBefore: pA.ratings.classical,
    blackRatingBefore: pB.ratings.classical,
    whiteRatingDelta: 0,
    blackRatingDelta: 0,
    result,
    termination: result === '1/2-1/2' ? 'Stalemate' : 'Checkmate',
    timeControl: STANDARD_TIME_CONTROLS.classical,
    eco: 'C50',
    openingName: 'Italian Game',
    pgn: '',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    finalFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    plyCount: 40,
    durationSeconds: 120,
    moves: [],
    isNotableUpset: false,
    isFinalMatch,
    playedAt: 1000 + roundNumber * 100,
  });

  // Only a drawn final -> importantVictoryGameId must remain null
  const drawOnlyH2H = deriveHeadToHead(pA, pB, [baseGame('g_draw_final', '1/2-1/2', 3, true)]);
  assert.ok(drawOnlyH2H);
  assert.equal(drawOnlyH2H.importantVictoryGameId, null);

  // Drawn final + earlier decisive win -> landmark must pick decisive win
  const mixedH2H = deriveHeadToHead(pA, pB, [
    baseGame('g_win_r1', '1-0', 1, false),
    baseGame('g_draw_final', '1/2-1/2', 3, true),
  ]);
  assert.equal(mixedH2H?.importantVictoryGameId, 'g_win_r1');

  // isTrueFinalRoundName and Semifinal legacy flag repair
  assert.equal(isTrueFinalRoundName('Semifinals'), false);
  assert.equal(isTrueFinalRoundName('Grand Final'), true);

  const knockoutTour = {
    ...world.tournaments[0],
    rounds: [
      { roundNumber: 1, name: 'Semifinals', pairings: [], completed: true },
      { roundNumber: 2, name: 'Final', pairings: [], completed: true },
    ],
  };
  const legacyWorld = {
    ...world,
    tournaments: [knockoutTour],
    games: [
      baseGame('g_semi_bug', '1-0', 1, true),
      baseGame('g_true_final', '0-1', 2, true),
    ],
  };
  const repaired = reconcileLiveMatchWorldState(legacyWorld);
  assert.equal(repaired.games.find((g) => g.id === 'g_semi_bug')?.isFinalMatch, false);
  assert.equal(repaired.games.find((g) => g.id === 'g_true_final')?.isFinalMatch, true);
});
