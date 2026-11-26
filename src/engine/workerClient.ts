import { AIPlayer, GameRecord, OpponentMemory, TimeControlCategory, TimeControlConfig } from '../types/chess';
import { sharedChessEngine } from './chessEngine';
import { playFullEngineGame } from './matchRunner';
import { Chess } from 'chess.js';

interface PendingReq {
  resolve: (val: unknown) => void;
  reject: (err: Error) => void;
}

class EngineWorkerClient {
  private worker: Worker | null = null;
  private pending = new Map<string, PendingReq>();
  private counter = 0;

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL('./chess.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (e: MessageEvent) => {
          const data = e.data;
          const req = this.pending.get(data.requestId);
          if (!req) return;
          this.pending.delete(data.requestId);
          if (data.type === 'error') {
            req.reject(new Error(data.error));
          } else {
            req.resolve(data);
          }
        };
        this.worker.onerror = () => {
          this.worker = null;
          for (const [, req] of this.pending) {
            req.reject(new Error('Worker failed'));
          }
          this.pending.clear();
        };
      } catch {
        return null;
      }
    }
    return this.worker;
  }

  public async chooseMoveAsync(params: {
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
  }): Promise<{
    moveSan: string;
    moveUci: string;
    evalCp: number;
    thinkTimeMs: number;
    isBook: boolean;
    commentary: string;
  }> {
    const w = this.ensureWorker();
    if (!w) {
      const res = sharedChessEngine.chooseMove(params);
      return {
        moveSan: res.move.san,
        moveUci: `${res.move.from}${res.move.to}${res.move.promotion ?? ''}`,
        evalCp: res.evalCp,
        thinkTimeMs: res.thinkTimeMs,
        isBook: res.isBook,
        commentary: res.commentary,
      };
    }

    const requestId = `req_${++this.counter}`;
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      w.postMessage({
        type: 'chooseMove',
        requestId,
        ...params,
      });
    });
  }

  public async evaluateFenAsync(fen: string, depth = 3): Promise<number> {
    const w = this.ensureWorker();
    if (!w) {
      return sharedChessEngine.evaluatePositionCp(fen, depth);
    }
    const requestId = `eval_${++this.counter}`;
    const res = (await new Promise((resolve, reject) => {
      this.pending.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      w.postMessage({ type: 'evaluateFen', requestId, fen, depth });
    })) as { evalCp: number };
    return res.evalCp;
  }

  public async simulateGameAsync(params: {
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
  }): Promise<GameRecord> {
    const w = this.ensureWorker();
    if (!w) {
      return playFullEngineGame(params);
    }
    const requestId = `game_${++this.counter}`;
    const res = (await new Promise((resolve, reject) => {
      this.pending.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      w.postMessage({ type: 'simulateGame', requestId, params });
    })) as { game: GameRecord };
    return res.game;
  }

  public getLegalSanFallback(fen: string): string | null {
    const c = new Chess(fen);
    const moves = c.moves();
    return moves[0] ?? null;
  }
}

export const engineWorkerClient = new EngineWorkerClient();
