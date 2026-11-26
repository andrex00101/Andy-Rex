import { LocalChessEngine } from './chessEngine';
import { playFullEngineGame } from './matchRunner';
import { AIPlayer, OpponentMemory, TimeControlCategory, TimeControlConfig } from '../types/chess';

const engine = new LocalChessEngine();

export interface WorkerMoveRequest {
  type: 'chooseMove';
  requestId: string;
  fen: string;
  sanHistory: string[];
  player: AIPlayer;
  opponent?: AIPlayer;
  opponentMemory?: OpponentMemory;
  strengthScale?: number;
  timeLimitMs?: number;
  remainingClockMs?: number;
  incrementMs?: number;
  timeControlCategory?: TimeControlCategory;
  performanceMode?: 'balanced' | 'high-depth' | 'battery-saver';
}

export interface WorkerAnalyzeRequest {
  type: 'evaluateFen';
  requestId: string;
  fen: string;
  depth?: number;
}

export interface WorkerSimulateGameRequest {
  type: 'simulateGame';
  requestId: string;
  params: {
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
  };
}

self.onmessage = (
  e: MessageEvent<WorkerMoveRequest | WorkerAnalyzeRequest | WorkerSimulateGameRequest>
) => {
  const msg = e.data;
  try {
    if (msg.type === 'chooseMove') {
      const result = engine.chooseMove({
        fen: msg.fen,
        sanHistory: msg.sanHistory,
        player: msg.player,
        opponent: msg.opponent,
        opponentMemory: msg.opponentMemory,
        strengthScale: msg.strengthScale,
        timeLimitMs: msg.timeLimitMs,
        remainingClockMs: msg.remainingClockMs,
        incrementMs: msg.incrementMs,
        timeControlCategory: msg.timeControlCategory,
        performanceMode: msg.performanceMode,
      });
      self.postMessage({
        type: 'moveResult',
        requestId: msg.requestId,
        moveSan: result.move.san,
        moveUci: `${result.move.from}${result.move.to}${result.move.promotion ?? ''}`,
        evalCp: result.evalCp,
        thinkTimeMs: result.thinkTimeMs,
        isBook: result.isBook,
        commentary: result.commentary,
      });
    } else if (msg.type === 'evaluateFen') {
      const evalCp = engine.evaluatePositionCp(msg.fen, msg.depth ?? 3);
      self.postMessage({
        type: 'evalResult',
        requestId: msg.requestId,
        evalCp,
      });
    } else if (msg.type === 'simulateGame') {
      const game = playFullEngineGame(msg.params);
      self.postMessage({
        type: 'gameResult',
        requestId: msg.requestId,
        game,
      });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      requestId: msg.requestId,
      error: err instanceof Error ? err.message : 'Worker engine error',
    });
  }
};
