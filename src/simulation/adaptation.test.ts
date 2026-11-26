import test from 'node:test';
import assert from 'node:assert/strict';
import { learnFromCompletedGame, progressPlayerSeason, runTrainingSession } from './adaptation';
import { createAIPlayerFromTemplate, STANDARD_TIME_CONTROLS } from './universe';
import { GameRecord } from '../types/chess';

test('runTrainingSession updates peak ratings and logs Training source in rating history when prospect rating lifts', () => {
  const prospect = createAIPlayerFromTemplate({
    name: 'Young Prospect',
    nationality: 'India',
    flag: '🇮🇳',
    age: 18,
    initialRating: 2200,
    potentialRating: 2700,
    style: 'Tactical Specialist',
    seed: 42,
  });

  prospect.ratings.peakClassical = prospect.ratings.classical;
  prospect.ratings.peakRapid = prospect.ratings.rapid;

  const beforeClassical = prospect.ratings.classical;
  const beforeRapid = prospect.ratings.rapid;
  const trained = runTrainingSession(prospect, 'tactical', 'Coach K', 2, 1.5);

  assert.ok(trained.ratings.classical > beforeClassical);
  assert.ok(trained.ratings.rapid > beforeRapid);
  assert.equal(trained.ratings.peakClassical, trained.ratings.classical);
  assert.equal(trained.ratings.peakRapid, trained.ratings.rapid);

  const trainingEntries = trained.ratings.history.filter((h) => h.reason === 'Training');
  assert.equal(trainingEntries.length, 2);
  assert.ok(trainingEntries.some((h) => h.category === 'Classical' && h.rating === trained.ratings.classical));
  assert.ok(trainingEntries.some((h) => h.category === 'Rapid' && h.rating === trained.ratings.rapid));
});

test('progressPlayerSeason records Season Drift snapshot and keeps peaks synchronized', () => {
  const prospect = createAIPlayerFromTemplate({
    name: 'Rising Talent',
    nationality: 'USA',
    flag: '🇺🇸',
    age: 19,
    initialRating: 2100,
    potentialRating: 2650,
    style: 'Positional Strategist',
    seed: 77,
  });

  const progressed = progressPlayerSeason(prospect, 2);
  assert.equal(progressed.age, 20);
  assert.ok(progressed.ratings.classical > prospect.ratings.classical);
  assert.equal(progressed.ratings.peakClassical, progressed.ratings.classical);
  assert.equal(progressed.ratings.peakRapid, progressed.ratings.rapid);
  assert.equal(progressed.ratings.peakBlitz, progressed.ratings.blitz);

  const driftEntry = progressed.ratings.history.find((h) => h.reason === 'Season Drift');
  assert.ok(driftEntry);
  assert.equal(driftEntry.rating, progressed.ratings.classical);
  assert.equal(driftEntry.season, 2);
});

test('learnFromCompletedGame ignores safety-capped or "*" incomplete records', () => {
  const pA = createAIPlayerFromTemplate({
    name: 'Alpha',
    nationality: 'Norway',
    flag: '🇳🇴',
    age: 26,
    initialRating: 2600,
    potentialRating: 2650,
    style: 'Solid Universal',
    seed: 10,
  });
  const pB = createAIPlayerFromTemplate({
    name: 'Beta',
    nationality: 'France',
    flag: '🇫🇷',
    age: 27,
    initialRating: 2580,
    potentialRating: 2630,
    style: 'Defensive Specialist',
    seed: 11,
  });

  const incompleteGame: GameRecord = {
    id: 'g_incomplete',
    tournamentId: 't1',
    tournamentName: 'Open',
    season: 1,
    roundNumber: 1,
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
    result: '*',
    termination: 'System Safety Limit',
    timeControl: STANDARD_TIME_CONTROLS.classical,
    eco: 'C50',
    openingName: 'Italian Game',
    pgn: '',
    initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    finalFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    plyCount: 0,
    durationSeconds: 0,
    moves: [],
    isNotableUpset: false,
    isFinalMatch: false,
    isSystemSafetyCapped: true,
    excludedFromOfficialStats: true,
    playedAt: Date.now(),
  };

  const after = learnFromCompletedGame(pA, pB, incompleteGame);
  assert.deepEqual(after, pA);
});
