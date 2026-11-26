import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { getArbiterStatus, buildPgnDocument, parseImportedPgn } from './arbiter';
import { buildSearchProfile, LocalChessEngine } from './chessEngine';
import { createAIPlayerFromTemplate } from '../simulation/universe';
import { StrengthLevel } from '../types/chess';

test('arbiter detects checkmate, stalemate, insufficient material, and repetition', () => {
  // Fool's mate
  const mate = new Chess();
  mate.move('f3');
  mate.move('e5');
  mate.move('g4');
  mate.move('Qh4#');
  const mateStatus = getArbiterStatus(mate);
  assert.equal(mateStatus.isOver, true);
  assert.equal(mateStatus.result, '0-1');
  assert.equal(mateStatus.termination, 'Checkmate');

  // Stalemate
  const stale = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  const staleStatus = getArbiterStatus(stale);
  assert.equal(staleStatus.isOver, true);
  assert.equal(staleStatus.result, '1/2-1/2');
  assert.equal(staleStatus.termination, 'Stalemate');

  // Insufficient material (K+B vs K)
  const insuff = new Chess('8/8/8/4k3/8/8/3B4/4K3 w - - 0 1');
  const insuffStatus = getArbiterStatus(insuff);
  assert.equal(insuffStatus.isOver, true);
  assert.equal(insuffStatus.result, '1/2-1/2');
  assert.equal(insuffStatus.termination, 'Insufficient Material');

  // Threefold repetition
  const rep = new Chess();
  for (let i = 0; i < 2; i++) {
    rep.move('Nf3');
    rep.move('Nf6');
    rep.move('Ng1');
    rep.move('Ng8');
  }
  const repStatus = getArbiterStatus(rep);
  assert.equal(repStatus.isOver, true);
  assert.equal(repStatus.result, '1/2-1/2');
  assert.equal(repStatus.termination, 'Threefold Repetition');
});

test('arbiter handles castling, en passant, and underpromotion cleanly', () => {
  const ep = new Chess('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3');
  const epMove = ep.move('exf6');
  assert.equal(epMove.isEnPassant(), true);

  const promo = new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  const under = promo.move('a8=N');
  assert.equal(under.promotion, 'n');

  const castle = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const oo = castle.move('O-O');
  assert.equal(oo.isKingsideCastle(), true);
});

test('engine generates legal moves across all 10 strength tiers', () => {
  const engine = new LocalChessEngine();
  const tiers: StrengthLevel[] = [
    'Beginner', 'Developing', 'Club', 'Intermediate', 'Advanced',
    'Expert', 'Master', 'Grandmaster', 'Elite', 'Super Elite',
  ];

  const chess = new Chess();
  chess.move('e4');
  chess.move('c5');
  chess.move('Nf3');

  for (const tier of tiers) {
    const p = createAIPlayerFromTemplate({
      name: `Test ${tier}`,
      nationality: 'Norway',
      flag: '🇳🇴',
      age: 24,
      initialRating: 1800,
      potentialRating: 2200,
      style: 'Tactical Specialist',
      seed: 101,
    });
    p.strengthLevel = tier;

    const decision = engine.chooseMove({
      fen: chess.fen(),
      sanHistory: chess.history(),
      player: p,
      timeLimitMs: 40,
    });

    const probe = new Chess(chess.fen());
    const applied = probe.move(decision.move.san);
    assert.ok(applied, `Move ${decision.move.san} must be legal for tier ${tier}`);
  }
});

test('PGN export and import preserves moves and result', () => {
  const pgn = buildPgnDocument({
    event: 'Test Masters',
    date: 'Season 1',
    round: 1,
    white: 'Alpha',
    black: 'Beta',
    whiteElo: 2600,
    blackElo: 2550,
    result: '1-0',
    eco: 'C50',
    opening: 'Italian Game',
    timeControlLabel: '90+30',
    termination: 'Checkmate',
    sanMoves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'],
  });
  const parsed = parseImportedPgn(pgn);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.result, '1-0');
  assert.equal(parsed.sanMoves.length, 7);
});

test('SearchProfile preferredColor produces bounded bias and TT isolates profiles and >=80 halfMove states', () => {
  const engine = new LocalChessEngine();

  const whiteSpecialist = createAIPlayerFromTemplate({
    name: 'White Specialist',
    nationality: 'Spain',
    flag: '🇪🇸',
    age: 26,
    initialRating: 2500,
    potentialRating: 2550,
    style: 'Aggressive Attacker',
    seed: 201,
  });
  whiteSpecialist.preferredColor = 'White';
  whiteSpecialist.attributes.aggression = 95;
  whiteSpecialist.attributes.defensiveDiscipline = 20;

  const defensiveBlack = createAIPlayerFromTemplate({
    name: 'Solid Defender',
    nationality: 'Germany',
    flag: '🇩🇪',
    age: 28,
    initialRating: 2500,
    potentialRating: 2550,
    style: 'Defensive Specialist',
    seed: 202,
  });
  defensiveBlack.preferredColor = 'Black';
  defensiveBlack.attributes.aggression = 15;
  defensiveBlack.attributes.defensiveDiscipline = 98;

  const profMatchSide = buildSearchProfile(whiteSpecialist, 1.0, undefined, 'Classical', 'balanced', 'w');
  const profOffSide = buildSearchProfile(whiteSpecialist, 1.0, undefined, 'Classical', 'balanced', 'b');
  assert.equal(profMatchSide.preferredColorBias, 1);
  assert.equal(profOffSide.preferredColorBias, -1);
  assert.ok(profMatchSide.aggressionFactor > profOffSide.aggressionFactor);
  assert.ok(profOffSide.defensiveFactor > profMatchSide.defensiveFactor);
  assert.notEqual(profMatchSide.profileSignature, profOffSide.profileSignature);

  // TT profile isolation check: asymmetric castled king safety shield evaluates differently for distinct profiles,
  // and warming the TT with profDef must never alter profMatchSide's cold evaluation
  const shieldFen = 'r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R4RK1 w kq - 0 12';
  const profDef = buildSearchProfile(defensiveBlack, 1.0, undefined, 'Classical', 'balanced', 'w');
  const coldAgg = new LocalChessEngine().evaluatePositionCp(shieldFen, 3, profMatchSide);
  const evalDef = engine.evaluatePositionCp(shieldFen, 3, profDef);
  const evalAggAfterDef = engine.evaluatePositionCp(shieldFen, 3, profMatchSide);
  assert.notEqual(coldAgg, evalDef);
  assert.equal(evalAggAfterDef, coldAgg);

  // TT halfMove >= 80 isolation check: Q vs K winning endgame must evaluate as winning at halfMove=0,
  // then evaluate as 0 (50-move draw on next quiet ply) at halfMove=99 without poisoning halfMove=0 afterwards.
  const qVsKFen0 = '7k/8/8/8/8/8/1Q6/K7 w - - 0 60';
  const qVsKFen99 = '7k/8/8/8/8/8/1Q6/K7 w - - 99 110';
  const freshEngine = new LocalChessEngine();
  const winEvalBefore = freshEngine.evaluatePositionCp(qVsKFen0, 3, profMatchSide);
  const drawEval99 = freshEngine.evaluatePositionCp(qVsKFen99, 3, profMatchSide);
  const winEvalAfter = freshEngine.evaluatePositionCp(qVsKFen0, 3, profMatchSide);
  assert.ok(winEvalBefore > 150);
  assert.equal(drawEval99, 0);
  assert.equal(winEvalAfter, winEvalBefore);
});
