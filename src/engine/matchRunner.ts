import { Chess } from 'chess.js';
import {
  AIPlayer,
  GameRecord,
  GameResult,
  MoveEntry,
  TerminationReason,
  TimeControlConfig,
} from '../types/chess';
import { buildPgnDocument, getArbiterStatus } from './arbiter';
import { sharedChessEngine } from './chessEngine';
import { classifyOpening } from './openings';

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
}

export function getRatingByTimeControl(player: AIPlayer, category: TimeControlConfig['category']): number {
  switch (category) {
    case 'Classical':
      return player.ratings.classical;
    case 'Rapid':
      return player.ratings.rapid;
    case 'Blitz':
      return player.ratings.blitz;
    case 'Bullet':
      return player.ratings.bullet;
  }
}

export function playFullEngineGame(params: {
  gameId: string;
  tournamentId: string;
  tournamentName: string;
  roundNumber: number;
  season: number;
  boardNumber: number;
  white: AIPlayer;
  black: AIPlayer;
  timeControl: TimeControlConfig;
  strengthScale?: number;
  performanceMode?: 'balanced' | 'high-depth' | 'battery-saver';
  aiThinkingTimeMs?: number;
  isFinalMatch?: boolean;
  seed?: number;
  maxPlies?: number;
  safetyCapPolicy?: 'exclude' | 'adjudicate';
}): GameRecord {
  const rng = createSeededRng(params.seed ?? (Date.now() ^ (params.roundNumber * 7919)));
  const chess = new Chess();
  const initialFen = chess.fen();
  const sanHistory: string[] = [];
  const moves: MoveEntry[] = [];

  let whiteClockMs = params.timeControl.initialSeconds * 1000;
  let blackClockMs = params.timeControl.initialSeconds * 1000;
  const incMs = params.timeControl.incrementSeconds * 1000;

  let result: GameResult = '1/2-1/2';
  let termination: TerminationReason = 'Fifty-Move Rule';
  let isSystemSafetyCapped = false;
  let adjudicatedFromSafetyCap = false;
  let excludedFromOfficialStats = false;
  const maxPlies = params.maxPlies ?? 260;

  const baseThinkBudget = params.aiThinkingTimeMs ?? 320;
  const moveTimeLimitMs =
    params.performanceMode === 'battery-saver'
      ? Math.max(20, Math.round(baseThinkBudget * 0.14))
      : params.performanceMode === 'high-depth'
      ? Math.max(70, Math.round(baseThinkBudget * 0.4))
      : Math.max(35, Math.round(baseThinkBudget * 0.22));

  let prevEval = 0;

  while (moves.length < maxPlies) {
    const status = getArbiterStatus(chess);
    if (status.isOver && status.result && status.termination) {
      result = status.result;
      termination = status.termination;
      break;
    }

    const turn = chess.turn();
    const activePlayer = turn === 'w' ? params.white : params.black;
    const opponent = turn === 'w' ? params.black : params.white;
    const activeMemory = activePlayer.memories[opponent.id];
    const remClock = turn === 'w' ? whiteClockMs : blackClockMs;

    const decision = sharedChessEngine.chooseMove({
      fen: chess.fen(),
      sanHistory,
      player: activePlayer,
      opponent,
      opponentMemory: activeMemory,
      strengthScale: params.strengthScale ?? 1.0,
      timeLimitMs: moveTimeLimitMs,
      remainingClockMs: remClock,
      incrementMs: incMs,
      timeControlCategory: params.timeControl.category,
      performanceMode: params.performanceMode ?? 'balanced',
      rng,
    });

    // Deduct simulated clock time
    if (turn === 'w') {
      whiteClockMs -= decision.thinkTimeMs;
      if (whiteClockMs <= 0) {
        whiteClockMs = 0;
        result = '0-1';
        termination = 'Time Forfeit';
        break;
      }
      whiteClockMs += incMs;
    } else {
      blackClockMs -= decision.thinkTimeMs;
      if (blackClockMs <= 0) {
        blackClockMs = 0;
        result = '1-0';
        termination = 'Time Forfeit';
        break;
      }
      blackClockMs += incMs;
    }

    const applied = chess.move(decision.move);
    sanHistory.push(applied.san);

    const evalSwing = turn === 'w' ? decision.evalCp - prevEval : prevEval - decision.evalCp;
    const isBlunder = !decision.isBook && evalSwing < -180;
    prevEval = decision.evalCp;

    moves.push({
      ply: moves.length + 1,
      san: applied.san,
      uci: `${applied.from}${applied.to}${applied.promotion ?? ''}`,
      fenAfter: chess.fen(),
      evalCp: decision.evalCp,
      whiteClockMs,
      blackClockMs,
      thinkTimeMs: decision.thinkTimeMs,
      commentary: decision.commentary,
      isBook: decision.isBook,
      isBlunder,
    });

    const postStatus = getArbiterStatus(chess);
    if (postStatus.isOver && postStatus.result && postStatus.termination) {
      result = postStatus.result;
      termination = postStatus.termination;
      break;
    }
  }

  // Explicit system safety limit (distinct from genuine chess-rule Dead Position Draw)
  if (moves.length >= maxPlies && !getArbiterStatus(chess).isOver) {
    isSystemSafetyCapped = true;
    termination = 'System Safety Limit';
    if (params.safetyCapPolicy === 'adjudicate') {
      adjudicatedFromSafetyCap = true;
      excludedFromOfficialStats = false;
      result = prevEval >= 150 ? '1-0' : prevEval <= -150 ? '0-1' : '1/2-1/2';
    } else {
      result = '*';
      excludedFromOfficialStats = true;
    }
  }

  const opening = classifyOpening(sanHistory);
  const wRat = getRatingByTimeControl(params.white, params.timeControl.category);
  const bRat = getRatingByTimeControl(params.black, params.timeControl.category);

  const pgn = buildPgnDocument({
    event: params.tournamentName,
    date: `Season ${params.season}`,
    round: params.roundNumber,
    white: params.white.name,
    black: params.black.name,
    whiteElo: wRat,
    blackElo: bRat,
    result,
    eco: opening.eco,
    opening: opening.name,
    timeControlLabel: params.timeControl.label,
    termination,
    sanMoves: sanHistory,
  });

  const durationSeconds = Math.round(
    (params.timeControl.initialSeconds * 2 - (whiteClockMs + blackClockMs) / 1000) +
      moves.length * params.timeControl.incrementSeconds
  );

  const ratingGap = Math.abs(wRat - bRat);
  const isNotableUpset =
    (result === '1-0' && wRat + 140 < bRat) || (result === '0-1' && bRat + 140 < wRat);

  return {
    id: params.gameId,
    tournamentId: params.tournamentId,
    tournamentName: params.tournamentName,
    roundNumber: params.roundNumber,
    season: params.season,
    boardNumber: params.boardNumber,
    whiteId: params.white.id,
    blackId: params.black.id,
    whiteTeamId: params.white.contract.teamId,
    blackTeamId: params.black.contract.teamId,
    whiteRatingBefore: Math.round(wRat),
    blackRatingBefore: Math.round(bRat),
    whiteRatingDelta: 0, // Populated by rating system
    blackRatingDelta: 0,
    result,
    termination,
    timeControl: params.timeControl,
    eco: opening.eco,
    openingName: opening.name,
    moves,
    pgn,
    initialFen,
    finalFen: chess.fen(),
    plyCount: moves.length,
    durationSeconds: Math.max(10, durationSeconds),
    playedAt: Date.now(),
    isFinalMatch: params.isFinalMatch,
    isNotableUpset: !excludedFromOfficialStats && isNotableUpset && ratingGap >= 140,
    isSystemSafetyCapped,
    adjudicatedFromSafetyCap,
    excludedFromOfficialStats,
  };
}
