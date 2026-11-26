import { Chess, Move } from 'chess.js';
import { GameResult, TerminationReason } from '../types/chess';

export interface ArbiterStatus {
  isOver: boolean;
  result?: GameResult;
  termination?: TerminationReason;
  inCheck: boolean;
  turn: 'w' | 'b';
  halfMoveClock: number;
  fullMoveNumber: number;
}

export function createChessInstance(fen?: string): Chess {
  return fen ? new Chess(fen) : new Chess();
}

export function getArbiterStatus(chess: Chess): ArbiterStatus {
  const turn = chess.turn();
  const inCheck = chess.inCheck();
  const fenParts = chess.fen().split(' ');
  const halfMoveClock = Number.parseInt(fenParts[4] ?? '0', 10) || 0;
  const fullMoveNumber = Number.parseInt(fenParts[5] ?? '1', 10) || 1;

  if (chess.isCheckmate()) {
    return {
      isOver: true,
      result: turn === 'w' ? '0-1' : '1-0',
      termination: 'Checkmate',
      inCheck,
      turn,
      halfMoveClock,
      fullMoveNumber,
    };
  }

  if (chess.isStalemate()) {
    return {
      isOver: true,
      result: '1/2-1/2',
      termination: 'Stalemate',
      inCheck,
      turn,
      halfMoveClock,
      fullMoveNumber,
    };
  }

  if (chess.isInsufficientMaterial()) {
    return {
      isOver: true,
      result: '1/2-1/2',
      termination: 'Insufficient Material',
      inCheck,
      turn,
      halfMoveClock,
      fullMoveNumber,
    };
  }

  if (chess.isThreefoldRepetition()) {
    return {
      isOver: true,
      result: '1/2-1/2',
      termination: 'Threefold Repetition',
      inCheck,
      turn,
      halfMoveClock,
      fullMoveNumber,
    };
  }

  if (halfMoveClock >= 150) {
    return {
      isOver: true,
      result: '1/2-1/2',
      termination: 'Seventy-Five-Move Rule',
      inCheck,
      turn,
      halfMoveClock,
      fullMoveNumber,
    };
  }

  if (chess.isDraw()) {
    return {
      isOver: true,
      result: '1/2-1/2',
      termination: 'Fifty-Move Rule',
      inCheck,
      turn,
      halfMoveClock,
      fullMoveNumber,
    };
  }

  return {
    isOver: false,
    inCheck,
    turn,
    halfMoveClock,
    fullMoveNumber,
  };
}

export function getLegalMovesDetailed(fen: string): Move[] {
  const chess = new Chess(fen);
  return chess.moves({ verbose: true });
}

export function getCapturedPiecesFromFen(fen: string): {
  capturedByWhite: Array<'p' | 'n' | 'b' | 'r' | 'q'>;
  capturedByBlack: Array<'p' | 'n' | 'b' | 'r' | 'q'>;
  materialDiff: number;
} {
  const startCounts: Record<string, number> = {
    P: 8, N: 2, B: 2, R: 2, Q: 1,
    p: 8, n: 2, b: 2, r: 2, q: 1,
  };
  const boardPart = fen.split(' ')[0] ?? '';
  for (const ch of boardPart) {
    if (ch in startCounts) {
      startCounts[ch] = Math.max(0, startCounts[ch] - 1);
    }
  }

  const order: Array<'q' | 'r' | 'b' | 'n' | 'p'> = ['q', 'r', 'b', 'n', 'p'];
  const values: Record<string, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };
  const capturedByWhite: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];
  const capturedByBlack: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const p of order) {
    for (let i = 0; i < startCounts[p]; i++) capturedByWhite.push(p);
    for (let i = 0; i < startCounts[p.toUpperCase()]; i++) capturedByBlack.push(p);
  }

  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (lower in values) {
      if (ch === ch.toUpperCase()) whiteMaterial += values[lower];
      else blackMaterial += values[lower];
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialDiff: whiteMaterial - blackMaterial,
  };
}

export function buildPgnDocument(params: {
  event: string;
  site?: string;
  date: string;
  round: number;
  white: string;
  black: string;
  whiteElo: number;
  blackElo: number;
  result: GameResult;
  eco: string;
  opening: string;
  timeControlLabel: string;
  termination: TerminationReason;
  sanMoves: string[];
  initialFen?: string;
}): string {
  const defaultFen = new Chess().fen();
  const headers = [
    `[Event "${params.event}"]`,
    `[Site "${params.site ?? 'Offline AI Chess Universe'}"]`,
    `[Date "${params.date}"]`,
    `[Round "${params.round}"]`,
    `[White "${params.white}"]`,
    `[Black "${params.black}"]`,
    `[Result "${params.result}"]`,
    `[WhiteElo "${Math.round(params.whiteElo)}"]`,
    `[BlackElo "${Math.round(params.blackElo)}"]`,
    `[ECO "${params.eco}"]`,
    `[Opening "${params.opening}"]`,
    `[TimeControl "${params.timeControlLabel}"]`,
    `[Termination "${params.termination}"]`,
  ];

  if (params.initialFen && params.initialFen !== defaultFen) {
    headers.push('[SetUp "1"]', `[FEN "${params.initialFen}"]`);
  }

  const moveTokens: string[] = [];
  for (let i = 0; i < params.sanMoves.length; i += 2) {
    const moveNum = Math.floor(i / 2) + 1;
    const w = params.sanMoves[i];
    const b = params.sanMoves[i + 1];
    if (b) moveTokens.push(`${moveNum}. ${w} ${b}`);
    else moveTokens.push(`${moveNum}. ${w}`);
  }
  moveTokens.push(params.result);

  return `${headers.join('\n')}\n\n${moveTokens.join(' ')}`;
}

export interface ParsedPgnResult {
  valid: boolean;
  error?: string;
  headers: Record<string, string>;
  sanMoves: string[];
  initialFen: string;
  finalFen: string;
  isCustomFen: boolean;
  result: GameResult;
  termination: TerminationReason;
  whiteElo: number | null;
  blackElo: number | null;
  timeControlSpec: { label: string; initialSeconds: number; incrementSeconds: number } | null;
  moveClocksMs: Array<number | null>;
}

function normalizeTerminationHeader(raw?: string, fallback?: TerminationReason): TerminationReason {
  if (!raw) return fallback ?? 'Unknown';
  const lower = raw.trim().toLowerCase();
  if (lower.includes('checkmate') || lower === 'normal') return fallback ?? 'Checkmate';
  if (lower.includes('time') || lower.includes('flag')) return 'Time Forfeit';
  if (lower.includes('resign')) return 'Resignation';
  if (lower.includes('stalemate')) return 'Stalemate';
  if (lower.includes('repetition')) return 'Threefold Repetition';
  if (lower.includes('insufficient')) return 'Insufficient Material';
  if (lower.includes('seventy-five') || lower.includes('75')) return 'Seventy-Five-Move Rule';
  if (lower.includes('fifty') || lower.includes('50')) return 'Fifty-Move Rule';
  if (lower.includes('forfeit')) return 'Forfeit';
  if (lower.includes('agree') || lower.includes('draw')) return 'Draw Agreement';
  if (lower.includes('safety')) return 'System Safety Limit';
  return fallback ?? 'Unknown';
}

function parseClockTagMs(comment: string | undefined): number | null {
  if (!comment) return null;
  const match = comment.match(/\[%clk\s+(\d+):(\d{1,2}):(\d{1,2})(?:\.\d+)?\]/i);
  if (!match) return null;
  const h = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  const s = Number.parseInt(match[3], 10);
  if (Number.isNaN(h) || Number.isNaN(m) || Number.isNaN(s)) return null;
  return (h * 3600 + m * 60 + s) * 1000;
}

function parsePgnTimeControl(raw?: string): { label: string; initialSeconds: number; incrementSeconds: number } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '?' || trimmed === '-') return null;
  const m = trimmed.match(/^(\d+)\+(\d+)$/);
  if (m) {
    const base = Number.parseInt(m[1], 10);
    const inc = Number.parseInt(m[2], 10);
    // PGN TimeControl often uses seconds when >= 60 (e.g. 600+5) or minutes+inc in short notation
    const initialSeconds = base >= 60 ? base : base * 60;
    return { label: trimmed, initialSeconds, incrementSeconds: inc };
  }
  const single = trimmed.match(/^(\d+)$/);
  if (single) {
    const secs = Number.parseInt(single[1], 10);
    return { label: trimmed, initialSeconds: secs >= 60 ? secs : secs * 60, incrementSeconds: 0 };
  }
  return null;
}

export function parseImportedPgn(pgnText: string): ParsedPgnResult {
  const defaultFen = new Chess().fen();
  const normalized = pgnText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return {
      valid: false,
      error: 'PGN input is empty.',
      headers: {},
      sanMoves: [],
      initialFen: defaultFen,
      finalFen: defaultFen,
      isCustomFen: false,
      result: '*',
      termination: 'Unknown',
      whiteElo: null,
      blackElo: null,
      timeControlSpec: null,
      moveClocksMs: [],
    };
  }

  try {
    // Check explicit [FEN] header before replaying so malformed FEN produces a clear error
    const fenHeaderMatch = normalized.match(/\[FEN\s+"([^"]+)"\]/i);
    const explicitFen = fenHeaderMatch?.[1]?.trim();
    if (explicitFen) {
      try {
        new Chess(explicitFen);
      } catch {
        return {
          valid: false,
          error: 'Invalid [FEN] starting position in PGN header.',
          headers: {},
          sanMoves: [],
          initialFen: defaultFen,
          finalFen: defaultFen,
          isCustomFen: true,
          result: '*',
          termination: 'Unknown',
          whiteElo: null,
          blackElo: null,
          timeControlSpec: null,
          moveClocksMs: [],
        };
      }
    }

    const chess = new Chess();
    chess.loadPgn(normalized);
    const headers = chess.getHeaders() as Record<string, string>;
    const sanMoves = chess.history();

    const initialFen = headers.FEN ? new Chess(headers.FEN).fen() : defaultFen;
    const isCustomFen = initialFen !== defaultFen;

    // Extract per-ply [%clk] annotations cleanly by replaying move-by-move on a fresh instance
    const commentByFen = new Map<string, string>();
    for (const c of chess.getComments()) {
      commentByFen.set(c.fen, c.comment);
    }

    const replay = new Chess(initialFen);
    const moveClocksMs: Array<number | null> = [];
    for (const san of sanMoves) {
      const mv = replay.move(san);
      if (!mv) {
        return {
          valid: false,
          error: `Illegal move encountered while verifying PGN: ${san}`,
          headers,
          sanMoves: [],
          initialFen,
          finalFen: defaultFen,
          isCustomFen,
          result: '*',
          termination: 'Unknown',
          whiteElo: null,
          blackElo: null,
          timeControlSpec: null,
          moveClocksMs: [],
        };
      }
      moveClocksMs.push(parseClockTagMs(commentByFen.get(replay.fen())));
    }

    const status = getArbiterStatus(replay);
    const rawHeaderResult = headers.Result?.trim();
    const movetextTailMatch = normalized.match(/(?:^|\s)(1-0|0-1|1\/2-1\/2|\*)\s*$/);
    const explicitResult = rawHeaderResult ?? movetextTailMatch?.[1];

    // Allow 0-move PGNs only if they specify a custom FEN or an explicit non-empty result header/token
    if (sanMoves.length === 0 && !isCustomFen && !explicitResult) {
      return {
        valid: false,
        error: 'PGN contains no moves and no starting FEN or result.',
        headers,
        sanMoves: [],
        initialFen,
        finalFen: initialFen,
        isCustomFen,
        result: '*',
        termination: 'Unknown',
        whiteElo: null,
        blackElo: null,
        timeControlSpec: null,
        moveClocksMs: [],
      };
    }

    // Validate contradiction between explicit result and final terminal board state
    if (status.isOver && explicitResult && explicitResult !== '*' && status.result && explicitResult !== status.result) {
      return {
        valid: false,
        error: `PGN result (${explicitResult}) contradicts the final board position (${status.termination}: ${status.result}).`,
        headers,
        sanMoves,
        initialFen,
        finalFen: replay.fen(),
        isCustomFen,
        result: explicitResult as GameResult,
        termination: status.termination ?? 'Unknown',
        whiteElo: null,
        blackElo: null,
        timeControlSpec: null,
        moveClocksMs,
      };
    }

    let result: GameResult = '*';
    if (explicitResult === '1-0' || explicitResult === '0-1' || explicitResult === '1/2-1/2' || explicitResult === '*') {
      result = explicitResult;
    } else if (status.result) {
      result = status.result;
    }

    const fallbackTerm: TerminationReason = status.termination
      ? status.termination
      : result === '1/2-1/2'
      ? 'Draw Agreement'
      : result === '1-0' || result === '0-1'
      ? 'Unknown'
      : 'Unknown';
    const termination = normalizeTerminationHeader(headers.Termination, fallbackTerm);

    const parsedWElo = Number.parseInt(headers.WhiteElo ?? '', 10);
    const parsedBElo = Number.parseInt(headers.BlackElo ?? '', 10);

    return {
      valid: true,
      headers,
      sanMoves,
      initialFen,
      finalFen: replay.fen(),
      isCustomFen,
      result,
      termination,
      whiteElo: Number.isFinite(parsedWElo) && parsedWElo > 0 ? parsedWElo : null,
      blackElo: Number.isFinite(parsedBElo) && parsedBElo > 0 ? parsedBElo : null,
      timeControlSpec: parsePgnTimeControl(headers.TimeControl),
      moveClocksMs,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid PGN format',
      headers: {},
      sanMoves: [],
      initialFen: defaultFen,
      finalFen: defaultFen,
      isCustomFen: false,
      result: '*',
      termination: 'Unknown',
      whiteElo: null,
      blackElo: null,
      timeControlSpec: null,
      moveClocksMs: [],
    };
  }
}
