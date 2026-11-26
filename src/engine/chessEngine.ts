import { Chess, Move } from 'chess.js';
import {
  AIPlayer,
  OpponentMemory,
  PlayingStyle,
  StrengthLevel,
  TimeControlCategory,
} from '../types/chess';
import { pickBookMove } from './openings';

// Fast 0x88 Board Representation for High-Speed Search
// Piece encoding: 0 empty, 1..6 white (P,N,B,R,Q,K), 9..14 black (p,n,b,r,q,k)
const EMPTY = 0;
const WP = 1, WN = 2, WB = 3, WR = 4, WQ = 5, WK = 6;
const BP = 9, BN = 10, BB = 11, BR = 12, BQ = 13, BK = 14;

const PIECE_VALUES = [0, 100, 320, 335, 500, 900, 20000];
const MG_PHASE_WEIGHTS = [0, 0, 1, 1, 2, 4, 0];

// Tapered Piece-Square Tables (from White's perspective, rank 8 at top = index 0..7)
const MG_PST: Record<number, number[]> = {
  1: [
     0,  0,  0,  0,  0,  0,  0,  0,
    98,134, 61, 95, 68,126, 34,-11,
    -6,  7, 26, 31, 65, 56, 25,-20,
   -14, 13,  6, 21, 23, 12, 17,-23,
   -27, -2, -5, 12, 17,  6, 10,-25,
   -26, -4, -4,-10,  3,  3, 33,-12,
   -35, -1,-20,-23,-15, 24, 38,-22,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  2: [
   -167,-89,-34,-49, 61,-97,-15,-107,
    -73,-41, 72, 36, 23, 62,  7,-17,
    -47, 60, 37, 65, 84,129, 73, 44,
     -9, 17, 19, 53, 37, 69, 18, 22,
    -13,  4, 16, 13, 28, 19, 21, -8,
    -23, -9, 12, 10, 19, 17, 25,-16,
    -29,-53,-12, -3, -1, 18,-14,-19,
   -105,-21,-58,-33,-17,-28,-19,-23,
  ],
  3: [
    -29,  4,-82,-37,-25,-42,  7, -8,
    -26, 16,-18,-13, 30, 59, 18,-47,
    -16, 37, 43, 40, 35, 50, 37, -2,
     -4,  5, 19, 50, 37, 37,  7, -2,
     -6, 13, 13, 26, 34, 12, 10,  4,
      0, 15, 15, 15, 14, 27, 18, 10,
      4, 15, 16,  0,  7, 21, 33,  1,
    -33, -3,-14,-21,-13,-12,-39,-21,
  ],
  4: [
     32, 42, 32, 51, 63,  9, 31, 43,
     27, 32, 58, 62, 80, 67, 26, 44,
     -5, 19, 26, 36, 17, 45, 61, 16,
    -24,-11,  7, 26, 24, 35, -8,-20,
    -36,-26,-12, -1,  9, -7,  6,-23,
    -45,-25,-16,-17,  3,  0, -5,-33,
    -44,-16,-20, -9, -1, 11, -6,-71,
    -19,-13,  1, 17, 16,  7,-37,-26,
  ],
  5: [
    -28,  0, 29, 12, 59, 44, 43, 45,
    -24,-39, -5,  1,-16, 57, 28, 54,
    -13,-17,  7,  8, 29, 56, 47, 57,
    -27,-27,-16,-16, -1, 17, -2,  1,
     -9,-26, -9,-10, -2, -4,  3, -3,
    -14,  2,-11, -2, -5,  2, 14,  5,
    -35, -8, 11,  2,  8, 15, -3,  1,
     -1,-18, -9, 10,-15,-25,-31,-50,
  ],
  6: [
    -65, 23, 16,-15,-56,-34,  2, 13,
     29, -1,-20, -7, -8, -4,-38,-29,
     -9, 24,  2,-16,-20,  6, 22,-22,
    -17,-20,-12,-27,-30,-25,-14,-36,
    -49, -1,-27,-39,-46,-44,-33,-51,
    -14,-14,-22,-46,-44,-30,-15,-27,
      1,  7, -8,-64,-43,-16,  9,  8,
    -15, 36, 12,-54,  8,-28, 24, 14,
  ],
};

const EG_PST: Record<number, number[]> = {
  1: [
     0,  0,  0,  0,  0,  0,  0,  0,
   178,173,158,134,147,132,165,187,
    94,100, 85, 67, 56, 53, 82, 84,
    32, 24, 13,  5, -2,  4, 17, 17,
    13,  9, -3, -7, -7, -8,  3, -1,
     4,  7, -6,  1,  0, -5, -1, -8,
    13,  8,  8, 10, 13,  0,  2, -7,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  2: [
    -58,-38,-13,-28,-31,-27,-63,-99,
    -25, -8,-25, -2, -9,-25,-24,-52,
    -24,-20, 10,  9, -1, -9,-19,-41,
    -17,  3, 22, 22, 22, 11,  8,-18,
    -18, -6, 16, 25, 16, 17,  4,-18,
    -23, -3, -1, 15, 10, -3,-20,-22,
    -42,-20,-10, -5, -2,-20,-23,-44,
    -29,-51,-23,-15,-22,-18,-50,-64,
  ],
  3: [
    -14,-21,-11, -8, -7, -9,-17,-24,
     -8, -4,  7,-12, -3,-13, -4,-14,
      2, -8,  0, -1, -2,  6,  0,  4,
     -3,  9, 12,  9, 14, 10,  3,  2,
     -6,  3, 13, 19,  7, 10, -3, -9,
    -12, -3,  8, 10, 13,  3, -7,-15,
    -14,-18, -7, -1,  4, -9,-15,-27,
    -23, -9,-23, -5, -9,-16, -5,-17,
  ],
  4: [
     13, 10, 18, 15, 12, 12,  8,  5,
     11, 13, 13, 11,-3,  3,  8,  3,
      7,  7,  7,  5,  4, -3, -5, -3,
      4,  3, 13,  1,  2,  1, -1,  2,
      3,  5,  8,  4, -5, -6, -8,-11,
     -4,  0, -5, -1, -7,-12, -8,-16,
     -6, -6,  0,  2, -9, -9,-11, -3,
     -9,  2,  3, -1, -5,-13,  4,-20,
  ],
  5: [
     -9, 22, 22, 27, 27, 19, 10, 20,
    -17, 20, 32, 41, 58, 25, 30,  0,
    -20,  6,  9, 49, 47, 35, 19,  9,
      3, 22, 24, 45, 57, 40, 57, 36,
    -18, 28, 19, 47, 31, 34, 39, 23,
    -16,-27, 15,  6,  9, 17, 10,  5,
    -22,-23,-30,-16,-16,-23,-36,-32,
    -33,-28,-22,-43, -5,-32,-20,-41,
  ],
  6: [
    -74,-35,-18,-18,-11, 15,  4,-17,
    -12, 17, 14, 17, 17, 38, 23, 11,
     10, 17, 23, 15, 20, 45, 44, 13,
     -8, 22, 24, 27, 26, 33, 26,  3,
    -18, -4, 21, 24, 27, 23,  9,-11,
    -19, -3, 11, 21, 23, 16,  7, -9,
    -27,-11,  4, 13, 14,  4, -5,-17,
    -53,-34,-21,-11,-28,-14,-24,-43,
  ],
};

// Deterministic Zobrist keys
const ZOBRIST_PIECE = new Int32Array(16 * 128);
const ZOBRIST_SIDE = 0x51a3b7c9;
const ZOBRIST_CASTLE = new Int32Array(16);
const ZOBRIST_EP = new Int32Array(16);

(function initZobrist() {
  let s = 0x9e3779b9;
  const next = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s | 0;
  };
  for (let i = 0; i < ZOBRIST_PIECE.length; i++) ZOBRIST_PIECE[i] = next();
  for (let i = 0; i < 16; i++) {
    ZOBRIST_CASTLE[i] = next();
    ZOBRIST_EP[i] = next();
  }
})();

const TT_EXACT = 0;
const TT_ALPHA = 1;
const TT_BETA = 2;

interface TTEntry {
  key: number;
  profileSignature: number;
  depth: number;
  flag: number;
  score: number;
  bestMove: number; // packed (from << 8) | to | (promo << 16)
}

const TT_SIZE = 1 << 16; // 65536 slots per search instance

const KNIGHT_OFFSETS = [-33, -31, -18, -14, 14, 18, 31, 33];
const BISHOP_OFFSETS = [-17, -15, 15, 17];
const ROOK_OFFSETS = [-16, -1, 1, 16];
const KING_OFFSETS = [-17, -16, -15, -1, 1, 15, 16, 17];

export interface SearchProfile {
  profileSignature: number;
  maxDepth: number;
  nodeBudget: number;
  blunderRate: number; // 0..0.35
  noiseCp: number;
  temperature: number; // softmax candidate selection temperature
  aggressionFactor: number; // 0.6..1.6
  positionalFactor: number;
  defensiveFactor: number;
  endgameFactor: number;
  riskFactor: number;
  preferredColorBias: number; // +1 preferred side, -1 non-preferred side, 0 balanced
}

function computeProfileSignature(params: {
  aggressionFactor: number;
  positionalFactor: number;
  defensiveFactor: number;
  endgameFactor: number;
  riskFactor: number;
  preferredColorBias: number;
}): number {
  const vals = [
    Math.round(params.aggressionFactor * 100),
    Math.round(params.positionalFactor * 100),
    Math.round(params.defensiveFactor * 100),
    Math.round(params.endgameFactor * 100),
    Math.round(params.riskFactor * 100),
    params.preferredColorBias + 2,
  ];
  let h = 2166136261;
  for (const v of vals) {
    h ^= v;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildSearchProfile(
  player: AIPlayer,
  strengthScale = 1.0,
  opponentMemory?: OpponentMemory,
  timeControlCategory: TimeControlCategory = 'Classical',
  performanceMode: 'balanced' | 'high-depth' | 'battery-saver' = 'balanced',
  sideToPlay?: 'w' | 'b'
): SearchProfile {
  const levelMap: Record<StrengthLevel, { depth: number; nodes: number; blunder: number; noise: number; temp: number }> = {
    Beginner: { depth: 1, nodes: 180, blunder: 0.28, noise: 130, temp: 95 },
    Developing: { depth: 2, nodes: 500, blunder: 0.16, noise: 85, temp: 65 },
    Club: { depth: 2, nodes: 1200, blunder: 0.09, noise: 55, temp: 42 },
    Intermediate: { depth: 3, nodes: 2500, blunder: 0.05, noise: 35, temp: 28 },
    Advanced: { depth: 3, nodes: 5000, blunder: 0.025, noise: 24, temp: 18 },
    Expert: { depth: 4, nodes: 9000, blunder: 0.012, noise: 16, temp: 12 },
    Master: { depth: 4, nodes: 15000, blunder: 0.005, noise: 10, temp: 8 },
    Grandmaster: { depth: 5, nodes: 24000, blunder: 0.002, noise: 6, temp: 5 },
    Elite: { depth: 5, nodes: 35000, blunder: 0.0, noise: 3, temp: 3 },
    'Super Elite': { depth: 6, nodes: 50000, blunder: 0.0, noise: 1, temp: 1 },
  };

  const base = levelMap[player.strengthLevel];
  let depth = base.depth;
  let nodes = Math.round(base.nodes * strengthScale);

  if (performanceMode === 'battery-saver') {
    depth = Math.max(1, depth - 1);
    nodes = Math.max(150, Math.round(nodes * 0.45));
  } else if (performanceMode === 'high-depth') {
    nodes = Math.round(nodes * 1.4);
  }

  // Time control specialty bonus (e.g., Rapid & Blitz Specialists perform sharper in fast time controls)
  const isFast = timeControlCategory === 'Blitz' || timeControlCategory === 'Bullet';
  const formBonus = player.development.form * 0.6;
  const prepBonus = opponentMemory ? opponentMemory.prepLevel * 0.12 : 0;

  // Consistency reduces noise and blunder rate; riskTolerance raises variance
  const consistencyNorm = player.attributes.consistency / 100;
  const riskNorm = player.attributes.riskTolerance / 100;
  const styleBonusAggression =
    player.style === 'Aggressive Attacker' || player.style === 'High-Risk High-Reward' ? 0.25 : 0;
  const styleBonusDef = player.style === 'Defensive Specialist' ? 0.28 : 0;
  const styleBonusEnd = player.style === 'Endgame Specialist' ? 0.25 : 0;
  const styleBonusPos = player.style === 'Positional Strategist' ? 0.25 : 0;

  // Bounded preferredColor strategic tendency:
  // playing preferred side nudges initiative/risk slightly upward; non-preferred side nudges defensive solidity
  let preferredColorBias = 0;
  if (sideToPlay && player.preferredColor !== 'Balanced') {
    const matches =
      (player.preferredColor === 'White' && sideToPlay === 'w') ||
      (player.preferredColor === 'Black' && sideToPlay === 'b');
    preferredColorBias = matches ? 1 : -1;
  }

  let effectiveNoise = Math.max(0, base.noise * (1.25 - consistencyNorm * 0.6) - prepBonus - formBonus * 0.4);
  if (isFast && player.style !== 'Rapid & Blitz Specialist') {
    effectiveNoise += 8;
  }

  const aggressionFactor =
    0.7 +
    (player.attributes.aggression / 100) * 0.7 +
    styleBonusAggression +
    (preferredColorBias > 0 ? 0.08 : 0);
  const positionalFactor = 0.7 + (player.attributes.positional / 100) * 0.65 + styleBonusPos;
  const defensiveFactor =
    0.7 +
    (player.attributes.defensiveDiscipline / 100) * 0.65 +
    styleBonusDef +
    (preferredColorBias < 0 ? 0.08 : 0);
  const endgameFactor = 0.7 + (player.attributes.endgame / 100) * 0.65 + styleBonusEnd;
  const riskFactor =
    0.7 +
    riskNorm * 0.6 +
    (preferredColorBias > 0 ? 0.06 : preferredColorBias < 0 ? -0.05 : 0);

  return {
    profileSignature: computeProfileSignature({
      aggressionFactor,
      positionalFactor,
      defensiveFactor,
      endgameFactor,
      riskFactor,
      preferredColorBias,
    }),
    maxDepth: Math.min(6, Math.max(1, depth)),
    nodeBudget: Math.max(150, nodes),
    blunderRate: Math.max(0, base.blunder * (1.25 - consistencyNorm * 0.65)),
    noiseCp: Math.round(effectiveNoise),
    temperature: Math.max(1, base.temp + riskNorm * 14 - consistencyNorm * 8),
    aggressionFactor,
    positionalFactor,
    defensiveFactor,
    endgameFactor,
    riskFactor,
    preferredColorBias,
  };
}

class FastBoard {
  board = new Uint8Array(128);
  turn: 0 | 1 = 0; // 0 white, 1 black
  castling = 0; // bit 0 WK, 1 WQ, 2 BK, 3 BQ
  ep = -1;
  halfMove = 0;
  kingSq = [0, 0];
  hash = 0;
  historyStack: Array<{
    from: number;
    to: number;
    captured: number;
    moved: number;
    promo: number;
    castling: number;
    ep: number;
    halfMove: number;
    hash: number;
    wkSq: number;
    bkSq: number;
  }> = [];

  loadFen(fen: string): void {
    this.board.fill(EMPTY);
    this.hash = 0;
    const parts = fen.split(' ');
    const rows = parts[0].split('/');
    const charToPiece: Record<string, number> = {
      P: WP, N: WN, B: WB, R: WR, Q: WQ, K: WK,
      p: BP, n: BN, b: BB, r: BR, q: BQ, k: BK,
    };

    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          c += Number.parseInt(ch, 10);
        } else {
          const sq = (r << 4) | c;
          const p = charToPiece[ch] ?? EMPTY;
          this.board[sq] = p;
          if (p === WK) this.kingSq[0] = sq;
          if (p === BK) this.kingSq[1] = sq;
          if (p !== EMPTY) this.hash ^= ZOBRIST_PIECE[(p << 7) | sq];
          c++;
        }
      }
    }

    this.turn = parts[1] === 'b' ? 1 : 0;
    if (this.turn === 1) this.hash ^= ZOBRIST_SIDE;

    this.castling = 0;
    const cStr = parts[2] ?? '-';
    if (cStr.includes('K')) this.castling |= 1;
    if (cStr.includes('Q')) this.castling |= 2;
    if (cStr.includes('k')) this.castling |= 4;
    if (cStr.includes('q')) this.castling |= 8;
    this.hash ^= ZOBRIST_CASTLE[this.castling];

    const epStr = parts[3] ?? '-';
    if (epStr !== '-' && epStr.length === 2) {
      const file = epStr.charCodeAt(0) - 97;
      const rank = 8 - Number.parseInt(epStr[1], 10);
      this.ep = (rank << 4) | file;
      this.hash ^= ZOBRIST_EP[file];
    } else {
      this.ep = -1;
    }

    this.halfMove = Number.parseInt(parts[4] ?? '0', 10) || 0;
    this.historyStack = [];
  }

  isSquareAttacked(sq: number, bySide: 0 | 1): boolean {
    const pawn = bySide === 0 ? WP : BP;
    const knight = bySide === 0 ? WN : BN;
    const bishop = bySide === 0 ? WB : BB;
    const rook = bySide === 0 ? WR : BR;
    const queen = bySide === 0 ? WQ : BQ;
    const king = bySide === 0 ? WK : BK;

    // Pawns
    if (bySide === 0) {
      const p1 = sq + 15;
      const p2 = sq + 17;
      if ((p1 & 0x88) === 0 && this.board[p1] === pawn) return true;
      if ((p2 & 0x88) === 0 && this.board[p2] === pawn) return true;
    } else {
      const p1 = sq - 15;
      const p2 = sq - 17;
      if ((p1 & 0x88) === 0 && this.board[p1] === pawn) return true;
      if ((p2 & 0x88) === 0 && this.board[p2] === pawn) return true;
    }

    // Knights
    for (let i = 0; i < 8; i++) {
      const t = sq + KNIGHT_OFFSETS[i];
      if ((t & 0x88) === 0 && this.board[t] === knight) return true;
    }

    // King
    for (let i = 0; i < 8; i++) {
      const t = sq + KING_OFFSETS[i];
      if ((t & 0x88) === 0 && this.board[t] === king) return true;
    }

    // Diagonals
    for (let i = 0; i < 4; i++) {
      const d = BISHOP_OFFSETS[i];
      let t = sq + d;
      while ((t & 0x88) === 0) {
        const p = this.board[t];
        if (p !== EMPTY) {
          if (p === bishop || p === queen) return true;
          break;
        }
        t += d;
      }
    }

    // Orthogonals
    for (let i = 0; i < 4; i++) {
      const d = ROOK_OFFSETS[i];
      let t = sq + d;
      while ((t & 0x88) === 0) {
        const p = this.board[t];
        if (p !== EMPTY) {
          if (p === rook || p === queen) return true;
          break;
        }
        t += d;
      }
    }

    return false;
  }

  inCheck(side: 0 | 1): boolean {
    return this.isSquareAttacked(this.kingSq[side], (side ^ 1) as 0 | 1);
  }

  generatePseudoMoves(capturesOnly = false): number[] {
    const moves: number[] = [];
    const side = this.turn;
    const isEnemy = (p: number) => p !== EMPTY && ((p & 8) !== (side << 3));

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = (r << 4) | c;
        const p = this.board[sq];
        if (p === EMPTY || ((p & 8) >> 3) !== side) continue;
        const pType = p & 7;

        if (pType === 1) {
          const dir = side === 0 ? -16 : 16;
          const startRank = side === 0 ? 6 : 1;
          const promoRank = side === 0 ? 0 : 7;

          // Single push
          if (!capturesOnly) {
            const f1 = sq + dir;
            if ((f1 & 0x88) === 0 && this.board[f1] === EMPTY) {
              if ((f1 >> 4) === promoRank) {
                moves.push(sq | (f1 << 8) | (5 << 16));
                moves.push(sq | (f1 << 8) | (4 << 16));
                moves.push(sq | (f1 << 8) | (3 << 16));
                moves.push(sq | (f1 << 8) | (2 << 16));
              } else {
                moves.push(sq | (f1 << 8));
                if (r === startRank) {
                  const f2 = f1 + dir;
                  if (this.board[f2] === EMPTY) {
                    moves.push(sq | (f2 << 8));
                  }
                }
              }
            }
          }

          // Captures
          for (const capOff of [dir - 1, dir + 1]) {
            const t = sq + capOff;
            if ((t & 0x88) !== 0) continue;
            if (isEnemy(this.board[t]) || t === this.ep) {
              if ((t >> 4) === promoRank) {
                moves.push(sq | (t << 8) | (5 << 16));
                moves.push(sq | (t << 8) | (4 << 16));
                moves.push(sq | (t << 8) | (3 << 16));
                moves.push(sq | (t << 8) | (2 << 16));
              } else {
                moves.push(sq | (t << 8));
              }
            }
          }
        } else if (pType === 2) {
          for (let i = 0; i < 8; i++) {
            const t = sq + KNIGHT_OFFSETS[i];
            if ((t & 0x88) !== 0) continue;
            const target = this.board[t];
            if (target === EMPTY) {
              if (!capturesOnly) moves.push(sq | (t << 8));
            } else if (isEnemy(target)) {
              moves.push(sq | (t << 8));
            }
          }
        } else if (pType === 3 || pType === 4 || pType === 5) {
          const offsets =
            pType === 3 ? BISHOP_OFFSETS : pType === 4 ? ROOK_OFFSETS : KING_OFFSETS;
          for (let i = 0; i < offsets.length; i++) {
            const d = offsets[i];
            let t = sq + d;
            while ((t & 0x88) === 0) {
              const target = this.board[t];
              if (target === EMPTY) {
                if (!capturesOnly) moves.push(sq | (t << 8));
              } else {
                if (isEnemy(target)) moves.push(sq | (t << 8));
                break;
              }
              t += d;
            }
          }
        } else if (pType === 6) {
          for (let i = 0; i < 8; i++) {
            const t = sq + KING_OFFSETS[i];
            if ((t & 0x88) !== 0) continue;
            const target = this.board[t];
            if (target === EMPTY) {
              if (!capturesOnly) moves.push(sq | (t << 8));
            } else if (isEnemy(target)) {
              moves.push(sq | (t << 8));
            }
          }
          if (!capturesOnly && !this.inCheck(side)) {
            if (side === 0) {
              if ((this.castling & 1) && this.board[0x75] === EMPTY && this.board[0x76] === EMPTY &&
                  !this.isSquareAttacked(0x75, 1) && !this.isSquareAttacked(0x76, 1)) {
                moves.push(0x74 | (0x76 << 8));
              }
              if ((this.castling & 2) && this.board[0x73] === EMPTY && this.board[0x72] === EMPTY && this.board[0x71] === EMPTY &&
                  !this.isSquareAttacked(0x73, 1) && !this.isSquareAttacked(0x72, 1)) {
                moves.push(0x74 | (0x72 << 8));
              }
            } else {
              if ((this.castling & 4) && this.board[0x05] === EMPTY && this.board[0x06] === EMPTY &&
                  !this.isSquareAttacked(0x05, 0) && !this.isSquareAttacked(0x06, 0)) {
                moves.push(0x04 | (0x06 << 8));
              }
              if ((this.castling & 8) && this.board[0x03] === EMPTY && this.board[0x02] === EMPTY && this.board[0x01] === EMPTY &&
                  !this.isSquareAttacked(0x03, 0) && !this.isSquareAttacked(0x02, 0)) {
                moves.push(0x04 | (0x02 << 8));
              }
            }
          }
        }
      }
    }

    return moves;
  }

  makeMove(move: number): boolean {
    const from = move & 0xff;
    const to = (move >> 8) & 0xff;
    const promo = (move >> 16) & 0xf;
    const moved = this.board[from];
    let captured = this.board[to];
    const side = this.turn;

    this.historyStack.push({
      from,
      to,
      captured,
      moved,
      promo,
      castling: this.castling,
      ep: this.ep,
      halfMove: this.halfMove,
      hash: this.hash,
      wkSq: this.kingSq[0],
      bkSq: this.kingSq[1],
    });

    // En passant capture
    if ((moved & 7) === 1 && to === this.ep) {
      const capSq = side === 0 ? to + 16 : to - 16;
      captured = this.board[capSq];
      this.board[capSq] = EMPTY;
      this.hash ^= ZOBRIST_PIECE[(captured << 7) | capSq];
    } else if (captured !== EMPTY) {
      this.hash ^= ZOBRIST_PIECE[(captured << 7) | to];
    }

    // Move piece
    this.hash ^= ZOBRIST_PIECE[(moved << 7) | from];
    this.board[from] = EMPTY;

    const placed = promo ? ((side << 3) | promo) : moved;
    this.board[to] = placed;
    this.hash ^= ZOBRIST_PIECE[(placed << 7) | to];

    // King updates & castling rook move
    if ((moved & 7) === 6) {
      this.kingSq[side] = to;
      if (Math.abs(to - from) === 2) {
        if (to === 0x76) {
          this.board[0x77] = EMPTY;
          this.board[0x75] = WR;
          this.hash ^= ZOBRIST_PIECE[(WR << 7) | 0x77] ^ ZOBRIST_PIECE[(WR << 7) | 0x75];
        } else if (to === 0x72) {
          this.board[0x70] = EMPTY;
          this.board[0x73] = WR;
          this.hash ^= ZOBRIST_PIECE[(WR << 7) | 0x70] ^ ZOBRIST_PIECE[(WR << 7) | 0x73];
        } else if (to === 0x06) {
          this.board[0x07] = EMPTY;
          this.board[0x05] = BR;
          this.hash ^= ZOBRIST_PIECE[(BR << 7) | 0x07] ^ ZOBRIST_PIECE[(BR << 7) | 0x05];
        } else if (to === 0x02) {
          this.board[0x00] = EMPTY;
          this.board[0x03] = BR;
          this.hash ^= ZOBRIST_PIECE[(BR << 7) | 0x00] ^ ZOBRIST_PIECE[(BR << 7) | 0x03];
        }
      }
    }

    // Update castling rights
    this.hash ^= ZOBRIST_CASTLE[this.castling];
    if (from === 0x74) this.castling &= ~3;
    if (from === 0x04) this.castling &= ~12;
    if (from === 0x77 || to === 0x77) this.castling &= ~1;
    if (from === 0x70 || to === 0x70) this.castling &= ~2;
    if (from === 0x07 || to === 0x07) this.castling &= ~4;
    if (from === 0x00 || to === 0x00) this.castling &= ~8;
    this.hash ^= ZOBRIST_CASTLE[this.castling];

    // Update EP
    if (this.ep !== -1) this.hash ^= ZOBRIST_EP[this.ep & 7];
    if ((moved & 7) === 1 && Math.abs(to - from) === 32) {
      this.ep = (from + to) >> 1;
      this.hash ^= ZOBRIST_EP[this.ep & 7];
    } else {
      this.ep = -1;
    }

    this.halfMove = (moved & 7) === 1 || captured !== EMPTY ? 0 : this.halfMove + 1;
    this.turn = (side ^ 1) as 0 | 1;
    this.hash ^= ZOBRIST_SIDE;

    if (this.inCheck(side)) {
      this.unmakeMove();
      return false;
    }
    return true;
  }

  unmakeMove(): void {
    const prev = this.historyStack.pop();
    if (!prev) return;
    this.turn = (this.turn ^ 1) as 0 | 1;
    this.castling = prev.castling;
    this.ep = prev.ep;
    this.halfMove = prev.halfMove;
    this.hash = prev.hash;
    this.kingSq[0] = prev.wkSq;
    this.kingSq[1] = prev.bkSq;

    this.board[prev.from] = prev.moved;
    this.board[prev.to] = EMPTY;

    if ((prev.moved & 7) === 1 && prev.to === prev.ep) {
      const capSq = this.turn === 0 ? prev.to + 16 : prev.to - 16;
      this.board[capSq] = this.turn === 0 ? BP : WP;
    } else if (prev.captured !== EMPTY) {
      this.board[prev.to] = prev.captured;
    }

    if ((prev.moved & 7) === 6 && Math.abs(prev.to - prev.from) === 2) {
      if (prev.to === 0x76) {
        this.board[0x77] = WR;
        this.board[0x75] = EMPTY;
      } else if (prev.to === 0x72) {
        this.board[0x70] = WR;
        this.board[0x73] = EMPTY;
      } else if (prev.to === 0x06) {
        this.board[0x07] = BR;
        this.board[0x05] = EMPTY;
      } else if (prev.to === 0x02) {
        this.board[0x00] = BR;
        this.board[0x03] = EMPTY;
      }
    }
  }
}

function squareNameTo0x88(sq: string): number {
  const file = sq.charCodeAt(0) - 97;
  const rank = 8 - Number.parseInt(sq[1], 10);
  return (rank << 4) | file;
}

function promoCharToCode(p?: string): number {
  if (!p) return 0;
  if (p === 'q') return 5;
  if (p === 'r') return 4;
  if (p === 'b') return 3;
  if (p === 'n') return 2;
  return 0;
}

export class LocalChessEngine {
  private tt: Array<TTEntry | null> = new Array(TT_SIZE).fill(null);
  private killers: number[][] = Array.from({ length: 64 }, () => [0, 0]);
  private historyHeuristic = new Int32Array(128 * 128);
  private nodes = 0;
  private stopSearch = false;
  private nodeLimit = 15000;
  private startTime = 0;
  private timeLimitMs = 1000;

  private evaluateBoard(board: FastBoard, profile?: SearchProfile): number {
    let mgScore = 0;
    let egScore = 0;
    let phase = 0;

    let whiteBishops = 0;
    let blackBishops = 0;
    const whitePawnFiles = new Uint8Array(8);
    const blackPawnFiles = new Uint8Array(8);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = (r << 4) | c;
        const p = board.board[sq];
        if (p === EMPTY) continue;
        const pType = p & 7;
        const isWhite = (p & 8) === 0;
        const idx = isWhite ? r * 8 + c : (7 - r) * 8 + c;
        const val = PIECE_VALUES[pType];
        const mg = val + MG_PST[pType][idx];
        const eg = val + EG_PST[pType][idx];
        phase += MG_PHASE_WEIGHTS[pType];

        if (isWhite) {
          mgScore += mg;
          egScore += eg;
          if (pType === 3) whiteBishops++;
          if (pType === 1) whitePawnFiles[c]++;
        } else {
          mgScore -= mg;
          egScore -= eg;
          if (pType === 3) blackBishops++;
          if (pType === 1) blackPawnFiles[c]++;
        }
      }
    }

    // Bishop pair
    if (whiteBishops >= 2) {
      mgScore += 32;
      egScore += 48;
    }
    if (blackBishops >= 2) {
      mgScore -= 32;
      egScore -= 48;
    }

    // Doubled & isolated pawns
    for (let c = 0; c < 8; c++) {
      if (whitePawnFiles[c] > 1) {
        mgScore -= 14 * (whitePawnFiles[c] - 1);
        egScore -= 18 * (whitePawnFiles[c] - 1);
      }
      if (blackPawnFiles[c] > 1) {
        mgScore += 14 * (blackPawnFiles[c] - 1);
        egScore += 18 * (blackPawnFiles[c] - 1);
      }
      const wIso = whitePawnFiles[c] > 0 && (c === 0 || whitePawnFiles[c - 1] === 0) && (c === 7 || whitePawnFiles[c + 1] === 0);
      const bIso = blackPawnFiles[c] > 0 && (c === 0 || blackPawnFiles[c - 1] === 0) && (c === 7 || blackPawnFiles[c + 1] === 0);
      if (wIso) {
        mgScore -= 12;
        egScore -= 16;
      }
      if (bIso) {
        mgScore += 12;
        egScore += 16;
      }
    }

    // King safety pawn shield
    const wkR = board.kingSq[0] >> 4;
    const wkC = board.kingSq[0] & 7;
    const bkR = board.kingSq[1] >> 4;
    const bkC = board.kingSq[1] & 7;
    const defMult = profile ? profile.defensiveFactor : 1.0;

    if (wkR >= 6) {
      let shield = 0;
      for (let dc = -1; dc <= 1; dc++) {
        const nc = wkC + dc;
        if (nc >= 0 && nc < 8 && board.board[((wkR - 1) << 4) | nc] === WP) shield += 14;
      }
      mgScore += Math.round(shield * defMult);
    }
    if (bkR <= 1) {
      let shield = 0;
      for (let dc = -1; dc <= 1; dc++) {
        const nc = bkC + dc;
        if (nc >= 0 && nc < 8 && board.board[((bkR + 1) << 4) | nc] === BP) shield += 14;
      }
      mgScore -= Math.round(shield * defMult);
    }

    // Personality scaling for aggression & endgame precision
    if (profile) {
      const aggBonus = Math.round((profile.aggressionFactor - 1) * 18);
      // Aggressive players favor open center / advanced pieces
      if (board.turn === 0) mgScore += aggBonus;
      else mgScore -= aggBonus;
    }

    const clampedPhase = Math.min(24, phase);
    const total = Math.round((mgScore * clampedPhase + egScore * (24 - clampedPhase)) / 24);
    return board.turn === 0 ? total : -total;
  }

  private scoreMove(board: FastBoard, move: number, ttMove: number, ply: number): number {
    if (move === ttMove) return 2_000_000;
    const from = move & 0xff;
    const to = (move >> 8) & 0xff;
    const promo = (move >> 16) & 0xf;
    const captured = board.board[to];
    const moved = board.board[from];

    let score = 0;
    if (captured !== EMPTY) {
      score += 1_000_000 + PIECE_VALUES[captured & 7] * 10 - PIECE_VALUES[moved & 7];
    } else if ((moved & 7) === 1 && to === board.ep) {
      score += 1_000_500;
    } else {
      if (this.killers[ply]?.[0] === move) score += 900_000;
      else if (this.killers[ply]?.[1] === move) score += 800_000;
      else score += this.historyHeuristic[(from << 7) | to];
    }
    if (promo) score += 950_000 + PIECE_VALUES[promo];
    return score;
  }

  private quiescence(board: FastBoard, alpha: number, beta: number, profile?: SearchProfile): number {
    this.nodes++;
    if ((this.nodes & 511) === 0) {
      if (this.nodes >= this.nodeLimit || performance.now() - this.startTime >= this.timeLimitMs) {
        this.stopSearch = true;
        return alpha;
      }
    }

    const standPat = this.evaluateBoard(board, profile);
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const captures = board.generatePseudoMoves(true);
    captures.sort((a, b) => this.scoreMove(board, b, 0, 0) - this.scoreMove(board, a, 0, 0));

    for (const move of captures) {
      if (!board.makeMove(move)) continue;
      const score = -this.quiescence(board, -beta, -alpha, profile);
      board.unmakeMove();
      if (this.stopSearch) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  private isRepetitionInSearch(board: FastBoard): boolean {
    if (board.halfMove < 4 || board.historyStack.length < 4) return false;
    const lookback = Math.min(board.halfMove, board.historyStack.length);
    for (let i = board.historyStack.length - 2; i >= board.historyStack.length - lookback; i -= 2) {
      if (board.historyStack[i]?.hash === board.hash) {
        return true;
      }
    }
    return false;
  }

  private alphaBeta(
    board: FastBoard,
    depth: number,
    alpha: number,
    beta: number,
    ply: number,
    allowNull: boolean,
    profile?: SearchProfile
  ): number {
    if (this.stopSearch) return alpha;
    this.nodes++;
    if ((this.nodes & 511) === 0) {
      if (this.nodes >= this.nodeLimit || performance.now() - this.startTime >= this.timeLimitMs) {
        this.stopSearch = true;
        return alpha;
      }
    }

    if (board.halfMove >= 100) return 0;
    if (ply > 0 && this.isRepetitionInSearch(board)) return 0;

    const inCheck = board.inCheck(board.turn);
    if (inCheck && depth <= 0) depth = 1;
    if (depth <= 0) return this.quiescence(board, alpha, beta, profile);

    const sig = profile?.profileSignature ?? 0;
    const drawSensitive = board.halfMove >= 80;
    const ttIdx = (board.hash >>> 0) & (TT_SIZE - 1);
    const ttEntry = this.tt[ttIdx];
    let ttMove = 0;
    if (!drawSensitive && ttEntry && ttEntry.key === board.hash && ttEntry.profileSignature === sig) {
      ttMove = ttEntry.bestMove;
      if (ttEntry.depth >= depth && ply > 0) {
        if (ttEntry.flag === TT_EXACT) return ttEntry.score;
        if (ttEntry.flag === TT_ALPHA && ttEntry.score <= alpha) return alpha;
        if (ttEntry.flag === TT_BETA && ttEntry.score >= beta) return beta;
      }
    }

    // Null move pruning
    if (allowNull && !inCheck && depth >= 3 && ply > 0) {
      board.turn = (board.turn ^ 1) as 0 | 1;
      board.hash ^= ZOBRIST_SIDE;
      const prevEp = board.ep;
      if (prevEp !== -1) board.hash ^= ZOBRIST_EP[prevEp & 7];
      board.ep = -1;

      const nullScore = -this.alphaBeta(board, depth - 3, -beta, -beta + 1, ply + 1, false, profile);

      board.ep = prevEp;
      if (prevEp !== -1) board.hash ^= ZOBRIST_EP[prevEp & 7];
      board.turn = (board.turn ^ 1) as 0 | 1;
      board.hash ^= ZOBRIST_SIDE;

      if (this.stopSearch) return alpha;
      if (nullScore >= beta) return beta;
    }

    const moves = board.generatePseudoMoves(false);
    moves.sort((a, b) => this.scoreMove(board, b, ttMove, ply) - this.scoreMove(board, a, ttMove, ply));

    let legalCount = 0;
    let bestMove = 0;
    const origAlpha = alpha;

    for (let i = 0; i < moves.length; i++) {
      const move = moves[i];
      const to = (move >> 8) & 0xff;
      const isCapture = board.board[to] !== EMPTY;

      if (!board.makeMove(move)) continue;
      legalCount++;

      let score: number;
      // Late Move Reductions (LMR)
      if (legalCount >= 4 && depth >= 3 && !inCheck && !isCapture && ((move >> 16) & 0xf) === 0) {
        score = -this.alphaBeta(board, depth - 2, -alpha - 1, -alpha, ply + 1, true, profile);
        if (score > alpha) {
          score = -this.alphaBeta(board, depth - 1, -beta, -alpha, ply + 1, true, profile);
        }
      } else {
        score = -this.alphaBeta(board, depth - 1, -beta, -alpha, ply + 1, true, profile);
      }

      board.unmakeMove();
      if (this.stopSearch) return alpha;

      if (score >= beta) {
        if (!isCapture && ply < 64) {
          this.killers[ply][1] = this.killers[ply][0];
          this.killers[ply][0] = move;
          const from = move & 0xff;
          this.historyHeuristic[(from << 7) | to] += depth * depth;
        }
        if (!drawSensitive) {
          this.tt[ttIdx] = {
            key: board.hash,
            profileSignature: sig,
            depth,
            flag: TT_BETA,
            score: beta,
            bestMove: move,
          };
        }
        return beta;
      }

      if (score > alpha) {
        alpha = score;
        bestMove = move;
      }
    }

    if (legalCount === 0) {
      return inCheck ? -19000 + ply : 0;
    }

    const flag = alpha > origAlpha ? TT_EXACT : TT_ALPHA;
    if (!drawSensitive) {
      this.tt[ttIdx] = {
        key: board.hash,
        profileSignature: sig,
        depth,
        flag,
        score: alpha,
        bestMove,
      };
    }
    return alpha;
  }

  public evaluatePositionCp(fen: string, depth = 3, profile?: SearchProfile): number {
    const board = new FastBoard();
    board.loadFen(fen);
    this.nodes = 0;
    this.stopSearch = false;
    this.nodeLimit = 12000;
    this.startTime = performance.now();
    this.timeLimitMs = 250;
    this.historyHeuristic.fill(0);
    for (let i = 0; i < this.killers.length; i++) {
      this.killers[i][0] = 0;
      this.killers[i][1] = 0;
    }
    const score = this.alphaBeta(board, depth, -30000, 30000, 0, true, profile);
    const out = board.turn === 0 ? score : -score;
    return out === 0 ? 0 : out;
  }

  public chooseMove(params: {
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
    rng?: () => number;
  }): {
    move: Move;
    evalCp: number;
    thinkTimeMs: number;
    isBook: boolean;
    commentary: string;
  } {
    const rng = params.rng ?? Math.random;
    const chess = new Chess(params.fen);
    const legalMoves = chess.moves({ verbose: true });
    if (legalMoves.length === 0) {
      throw new Error('No legal moves available in position');
    }

    // 1. Opening book & Adaptive Opponent Preparation
    const bookDepthLimit = Math.max(
      2,
      Math.round((params.player.attributes.openingPrep / 100) * 14) +
        (params.player.style === 'Opening Theorist' ? 4 : 0)
    );

    if (params.sanHistory.length < bookDepthLimit) {
      const legalSans = legalMoves.map((m) => m.san);
      const bookSan = pickBookMove(
        params.sanHistory,
        legalSans,
        params.player.preferredOpenings,
        params.opponentMemory?.preparedCounterLine,
        params.player.style === 'Unpredictable Creative' ? 85 : params.player.attributes.riskTolerance,
        rng
      );
      if (bookSan) {
        const chosen = legalMoves.find((m) => m.san === bookSan);
        if (chosen) {
          const thinkMs = Math.round(140 + rng() * 260);
          const note =
            params.opponentMemory?.preparedCounterLine && params.sanHistory.length >= 2
              ? `${params.player.name} plays prepared theory (${bookSan}) targeting ${params.opponent?.name ?? 'opponent'}'s repertoire.`
              : `${params.player.name} follows opening theory with ${bookSan}.`;
          return {
            move: chosen,
            evalCp: 15,
            thinkTimeMs: thinkMs,
            isBook: true,
            commentary: note,
          };
        }
      }
    }

    // Only one legal move
    if (legalMoves.length === 1) {
      return {
        move: legalMoves[0],
        evalCp: 0,
        thinkTimeMs: 90,
        isBook: false,
        commentary: `${params.player.name} plays forced move ${legalMoves[0].san}.`,
      };
    }

    // 2. Real Alpha-Beta Search with Personality & Strength Calibration
    const profile = buildSearchProfile(
      params.player,
      params.strengthScale ?? 1.0,
      params.opponentMemory,
      params.timeControlCategory ?? 'Classical',
      params.performanceMode ?? 'balanced',
      chess.turn()
    );

    const board = new FastBoard();
    board.loadFen(params.fen);
    this.nodes = 0;
    this.stopSearch = false;
    this.nodeLimit = profile.nodeBudget;
    this.startTime = performance.now();
    this.timeLimitMs = params.timeLimitMs ?? 450;
    this.historyHeuristic.fill(0);

    // Score each legal root move across iterative deepening
    const rootCandidates: Array<{ move: Move; packed: number; score: number }> = legalMoves.map((m) => {
      const from = squareNameTo0x88(m.from);
      const to = squareNameTo0x88(m.to);
      const promo = promoCharToCode(m.promotion);
      return {
        move: m,
        packed: from | (to << 8) | (promo << 16),
        score: 0,
      };
    });

    for (let depth = 1; depth <= profile.maxDepth; depth++) {
      for (const cand of rootCandidates) {
        if (!board.makeMove(cand.packed)) continue;
        let score = -this.alphaBeta(board, depth - 1, -30000, 30000, 1, true, profile);
        board.unmakeMove();
        if (this.stopSearch) break;

        // Personality move-level shaping (without illegal moves!)
        if (cand.move.captured && profile.aggressionFactor > 1.05) {
          score += Math.round(12 * (profile.aggressionFactor - 1));
        }
        if (cand.move.san.includes('+') && profile.aggressionFactor > 1.05) {
          score += Math.round(16 * (profile.aggressionFactor - 1));
        }
        if ((cand.move.san === 'O-O' || cand.move.san === 'O-O-O') && profile.defensiveFactor > 1.0) {
          score += Math.round(18 * (profile.defensiveFactor - 1));
        }
        if (params.player.style === 'Unpredictable Creative' && !cand.move.captured) {
          score += Math.round((rng() - 0.5) * 28);
        }

        cand.score = score;
      }
      if (this.stopSearch) break;
      rootCandidates.sort((a, b) => b.score - a.score);
    }

    rootCandidates.sort((a, b) => b.score - a.score);

    // 3. Strength-calibrated candidate selection (prevents deterministic clones & simulates true skill tiers)
    let selected = rootCandidates[0];

    if (rng() < profile.blunderRate && rootCandidates.length > 2) {
      // Lower-tier AI occasional tactical oversight
      const maxIdx = Math.min(rootCandidates.length - 1, 5);
      const idx = 1 + Math.floor(rng() * maxIdx);
      selected = rootCandidates[idx];
    } else if (profile.noiseCp > 0 || profile.temperature > 5) {
      const topScore = rootCandidates[0].score;
      const topPool = rootCandidates
        .slice(0, 4)
        .filter((c) => topScore - c.score <= Math.max(20, profile.noiseCp * 1.4));
      if (topPool.length > 1) {
        const weights = topPool.map((c) =>
          Math.exp((c.score - topScore) / Math.max(10, profile.temperature))
        );
        const sum = weights.reduce((a, b) => a + b, 0);
        let r = rng() * sum;
        for (let i = 0; i < topPool.length; i++) {
          r -= weights[i];
          if (r <= 0) {
            selected = topPool[i];
            break;
          }
        }
      }
    }

    // 4. Time-management calculation (simulated realistic clock consumption)
    const remaining = params.remainingClockMs ?? 300_000;
    const inc = params.incrementMs ?? 0;
    const tmNorm = params.player.attributes.timeManagement / 100;
    const baseThinkRatio = 0.025 + (1 - tmNorm) * 0.022;
    const complexityMult =
      rootCandidates.length > 28 && Math.abs(rootCandidates[0].score - (rootCandidates[1]?.score ?? 0)) < 35
        ? 1.45
        : 0.85;
    const simClockUsedMs = Math.min(
      Math.max(400, remaining * 0.25),
      Math.max(350, Math.round((remaining * baseThinkRatio + inc * 0.6) * complexityMult * (0.8 + rng() * 0.4)))
    );

    const whitePerspEval = chess.turn() === 'w' ? selected.score : -selected.score;
    const styleDesc = buildCommentary(params.player, selected.move, whitePerspEval, chess.turn());

    return {
      move: selected.move,
      evalCp: whitePerspEval,
      thinkTimeMs: simClockUsedMs,
      isBook: false,
      commentary: styleDesc,
    };
  }
}

function buildCommentary(player: AIPlayer, move: Move, evalCp: number, turn: 'w' | 'b'): string {
  const advantage = turn === 'w' ? evalCp : -evalCp;
  if (move.san.includes('#')) return `${player.name} delivers checkmate with ${move.san}!`;
  if (move.san.includes('+')) return `${player.name} checks the king with ${move.san}.`;
  if (move.captured) return `${player.name} captures on ${move.to} (${move.san}).`;
  if (move.san === 'O-O' || move.san === 'O-O-O') return `${player.name} castles (${move.san}) to secure the king.`;
  if (advantage > 180) return `${player.name} presses a decisive advantage via ${move.san}.`;
  if (advantage < -180) return `${player.name} fights back defensively with ${move.san}.`;
  return `${player.name} plays ${move.san}.`;
}

export function predictMatchup(
  white: AIPlayer,
  black: AIPlayer,
  category: TimeControlCategory = 'Classical',
  whiteMem?: OpponentMemory,
  blackMem?: OpponentMemory
): {
  whiteWinPct: number;
  drawPct: number;
  blackWinPct: number;
  expectedScoreWhite: number;
  favoredReason: string;
} {
  const getRat = (p: AIPlayer) =>
    category === 'Classical'
      ? p.ratings.classical
      : category === 'Rapid'
      ? p.ratings.rapid
      : category === 'Blitz'
      ? p.ratings.blitz
      : p.ratings.bullet;

  const wEff =
    getRat(white) +
    35 + // White first-move advantage
    white.development.form * 1.8 +
    (whiteMem ? whiteMem.prepLevel * 0.45 : 0);
  const bEff =
    getRat(black) +
    black.development.form * 1.8 +
    (blackMem ? blackMem.prepLevel * 0.45 : 0);

  const diff = wEff - bEff;
  const expectedWhite = 1 / (1 + Math.pow(10, -diff / 400));

  // Draw probability scales higher when ratings are close and high
  const avgRating = (getRat(white) + getRat(black)) / 2;
  const closeness = Math.exp(-(diff * diff) / (2 * 220 * 220));
  const drawBase = Math.min(0.46, Math.max(0.14, 0.22 + ((avgRating - 1400) / 1400) * 0.16)) * closeness;

  const whiteWin = Math.max(0.03, Math.min(0.94, expectedWhite - drawBase / 2));
  const blackWin = Math.max(0.03, Math.min(0.94, 1 - expectedWhite - drawBase / 2));
  const sum = whiteWin + drawBase + blackWin;

  const whiteWinPct = Math.round((whiteWin / sum) * 100);
  const drawPct = Math.round((drawBase / sum) * 100);
  const blackWinPct = Math.max(1, 100 - whiteWinPct - drawPct);

  let favoredReason = 'Evenly matched encounter';
  if (Math.abs(diff) > 120) {
    const fav = diff > 0 ? white.name : black.name;
    favoredReason = `${fav} holds a clear rating & preparation edge.`;
  } else if ((whiteMem?.prepLevel ?? 0) > 55) {
    favoredReason = `${white.name} brings deep opponent-specific preparation.`;
  } else if ((blackMem?.prepLevel ?? 0) > 55) {
    favoredReason = `${black.name} has studied ${white.name}'s patterns closely.`;
  } else if (white.style === 'Aggressive Attacker' && black.style === 'Defensive Specialist') {
    favoredReason = `Classic stylistic clash: ${white.name}'s attack vs ${black.name}'s defense.`;
  }

  return {
    whiteWinPct,
    drawPct,
    blackWinPct,
    expectedScoreWhite: expectedWhite,
    favoredReason,
  };
}

export const sharedChessEngine = new LocalChessEngine();
