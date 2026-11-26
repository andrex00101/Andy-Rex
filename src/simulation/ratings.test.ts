import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMatchRatingUpdates, calculateEloUpdate, calculateGlicko2Update } from './ratings';
import { createAIPlayerFromTemplate } from '../simulation/universe';

test('Elo calculation rewards upsets more than expected wins and handles draws symmetrically', () => {
  const upset = calculateEloUpdate({
    ratingA: 1800,
    ratingB: 2400,
    scoreA: 1,
    gamesPlayedA: 50,
    gamesPlayedB: 50,
  });
  const expected = calculateEloUpdate({
    ratingA: 2400,
    ratingB: 1800,
    scoreA: 1,
    gamesPlayedA: 50,
    gamesPlayedB: 50,
  });
  assert.ok(upset.deltaA > expected.deltaA);
  assert.ok(upset.deltaB < 0);

  const equalDraw = calculateEloUpdate({
    ratingA: 2200,
    ratingB: 2200,
    scoreA: 0.5,
    gamesPlayedA: 40,
    gamesPlayedB: 40,
  });
  assert.equal(equalDraw.deltaA, 0);
  assert.equal(equalDraw.deltaB, 0);
});

test('Glicko-2 calculation updates rating, RD, and volatility cleanly', () => {
  const res = calculateGlicko2Update({
    ratingA: 2100,
    rdA: 120,
    volA: 0.06,
    ratingB: 2300,
    rdB: 80,
    volB: 0.06,
    scoreA: 1,
  });
  assert.ok(res.deltaA > 10);
  assert.ok(res.deltaB < 0);
  assert.ok(res.newRdA < 120);
});

test('applyMatchRatingUpdates persists rating history and updates peak rating', () => {
  const w = createAIPlayerFromTemplate({
    name: 'White Player',
    nationality: 'Norway',
    flag: '🇳🇴',
    age: 22,
    initialRating: 2200,
    potentialRating: 2500,
    style: 'Solid Universal',
    seed: 1,
  });
  const b = createAIPlayerFromTemplate({
    name: 'Black Player',
    nationality: 'India',
    flag: '🇮🇳',
    age: 25,
    initialRating: 2450,
    potentialRating: 2600,
    style: 'Tactical Specialist',
    seed: 2,
  });

  const upd = applyMatchRatingUpdates({
    white: w,
    black: b,
    result: '1-0',
    category: 'Classical',
    ratingSystem: 'Elo',
    gameId: 'g_test_1',
    season: 1,
  });

  assert.ok(upd.whiteDelta > 0);
  assert.ok(upd.blackDelta < 0);
  assert.equal(upd.updatedWhite.ratings.peakClassical, upd.updatedWhite.ratings.classical);
  assert.equal(upd.updatedWhite.ratings.history.length, 1);
  assert.equal(upd.updatedWhite.ratings.history[0].gameId, 'g_test_1');
});

test('applyMatchRatingUpdates skips rating changes and history for * safety-capped games', () => {
  const w = createAIPlayerFromTemplate({
    name: 'White Player',
    nationality: 'Norway',
    flag: '🇳🇴',
    age: 22,
    initialRating: 2200,
    potentialRating: 2500,
    style: 'Solid Universal',
    seed: 1,
  });
  const b = createAIPlayerFromTemplate({
    name: 'Black Player',
    nationality: 'India',
    flag: '🇮🇳',
    age: 25,
    initialRating: 2450,
    potentialRating: 2600,
    style: 'Tactical Specialist',
    seed: 2,
  });

  const upd = applyMatchRatingUpdates({
    white: w,
    black: b,
    result: '*',
    category: 'Classical',
    ratingSystem: 'Elo',
    gameId: 'g_safety_cap',
    season: 1,
  });

  assert.equal(upd.whiteDelta, 0);
  assert.equal(upd.blackDelta, 0);
  assert.equal(upd.updatedWhite.ratings.classical, 2200);
  assert.equal(upd.updatedBlack.ratings.classical, 2450);
  assert.equal(upd.updatedWhite.ratings.history.length, 0);
});
