import test from 'node:test';
import assert from 'node:assert/strict';
import { parseImportedPgn } from './arbiter';

test('parseImportedPgn supports custom FEN/SetUp headers, zero-move PGNs, and [%clk] annotations', () => {
  const customFenPgn = `[Event "Endgame Study"]
[White "Kasparov"]
[Black "Karpov"]
[WhiteElo "2812"]
[BlackElo "2740"]
[TimeControl "600+5"]
[SetUp "1"]
[FEN "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1"]
[Result "1-0"]

1. Re8# {[%clk 0:08:42]} 1-0`;

  const parsed = parseImportedPgn(customFenPgn);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.isCustomFen, true);
  assert.equal(parsed.result, '1-0');
  assert.equal(parsed.termination, 'Checkmate');
  assert.equal(parsed.sanMoves.length, 1);
  assert.equal(parsed.whiteElo, 2812);
  assert.equal(parsed.blackElo, 2740);
  assert.equal(parsed.timeControlSpec?.initialSeconds, 600);
  assert.equal(parsed.timeControlSpec?.incrementSeconds, 5);
  assert.equal(parsed.moveClocksMs[0], 522000);

  // Zero-move PGN with explicit FEN + Result
  const zeroMoveFen = `[Event "Adjudicated FEN"]
[SetUp "1"]
[FEN "8/8/8/8/8/5K2/5Q2/7k w - - 0 1"]
[Result "1-0"]

1-0`;
  const zeroParsed = parseImportedPgn(zeroMoveFen);
  assert.equal(zeroParsed.valid, true);
  assert.equal(zeroParsed.sanMoves.length, 0);
  assert.equal(zeroParsed.result, '1-0');
});

test('parseImportedPgn rejects invalid FEN, illegal moves, and contradicting checkmate results', () => {
  const badFen = parseImportedPgn(`[SetUp "1"]\n[FEN "not-a-valid-fen"]\n1. e4 1-0`);
  assert.equal(badFen.valid, false);
  assert.match(badFen.error ?? '', /FEN/i);

  // Fool's mate (Black checkmates White on move 2 -> 0-1), but header falsely claims 1-0
  const contradiction = parseImportedPgn(`[Result "1-0"]\n\n1. f3 e5 2. g4 Qh4# 1-0`);
  assert.equal(contradiction.valid, false);
  assert.match(contradiction.error ?? '', /contradicts/i);

  const illegal = parseImportedPgn(`1. e4 e5 2. Qh5 Ke7 3. Qxe5+ Qxe5`);
  assert.equal(illegal.valid, false);
});
