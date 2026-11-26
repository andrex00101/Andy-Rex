import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { BoardThemeId, PieceSetId } from '../types/chess';
import { getCapturedPiecesFromFen } from '../engine/arbiter';
import {
  getDefaultFocusSquare,
  getPieceFullName,
  GridNavKey,
  moveGridSquare,
} from './chessBoardUtils';

export const BOARD_THEMES: Record<
  BoardThemeId,
  { name: string; light: string; dark: string; lastMove: string; border: string }
> = {
  'classic-wood': {
    name: 'Classic Wood',
    light: '#F0D9B5',
    dark: '#B58863',
    lastMove: 'rgba(205, 210, 106, 0.55)',
    border: '#5C4028',
  },
  walnut: {
    name: 'Walnut',
    light: '#EADBC8',
    dark: '#7D5A44',
    lastMove: 'rgba(201, 162, 78, 0.45)',
    border: '#3E2B1E',
  },
  'tournament-green': {
    name: 'Tournament Green',
    light: '#EEEED2',
    dark: '#769656',
    lastMove: 'rgba(246, 246, 105, 0.52)',
    border: '#3D5229',
  },
  marble: {
    name: 'Marble',
    light: '#F4F4F0',
    dark: '#9AA5AA',
    lastMove: 'rgba(201, 162, 78, 0.42)',
    border: '#475569',
  },
  slate: {
    name: 'Slate',
    light: '#CBD5E1',
    dark: '#64748B',
    lastMove: 'rgba(234, 179, 8, 0.45)',
    border: '#334155',
  },
  'minimal-modern': {
    name: 'Minimal Modern',
    light: '#FAFAFA',
    dark: '#D4D4D8',
    lastMove: 'rgba(24, 24, 27, 0.14)',
    border: '#A1A1AA',
  },
  'dark-luxury': {
    name: 'Dark Luxury',
    light: '#4B5057',
    dark: '#23272D',
    lastMove: 'rgba(201, 162, 78, 0.35)',
    border: '#111315',
  },
  custom: {
    name: 'Custom Colors',
    light: '#EFE6D5',
    dark: '#7C5840',
    lastMove: 'rgba(201, 162, 78, 0.45)',
    border: '#334155',
  },
};

export const PIECE_SET_LABELS: Record<PieceSetId, string> = {
  'classic-staunton': 'Classic Staunton',
  modern: 'Modern Geometric',
  minimalist: 'Minimalist',
  wooden: 'Carved Wooden',
  metallic: 'Brushed Metallic',
  'premium-tournament': 'Premium Tournament',
  'high-contrast': 'High-Contrast Accessibility',
};

interface PieceSvgProps {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: 'w' | 'b';
  pieceSet: PieceSetId;
}

export const ChessPieceSvg: React.FC<PieceSvgProps> = ({ type, color, pieceSet }) => {
  const palette = useMemo(() => {
    const isWhite = color === 'w';
    switch (pieceSet) {
      case 'wooden':
        return isWhite
          ? { fill: '#F7E7CE', stroke: '#5C3D22', detail: '#9C734B', accent: '#E8CFA8' }
          : { fill: '#5C3A21', stroke: '#231308', detail: '#C99B6B', accent: '#3F2513' };
      case 'metallic':
        return isWhite
          ? { fill: '#E2E8F0', stroke: '#334155', detail: '#64748B', accent: '#F8FAFC' }
          : { fill: '#334155', stroke: '#0F172A', detail: '#CBD5E1', accent: '#1E293B' };
      case 'high-contrast':
        return isWhite
          ? { fill: '#FFFFFF', stroke: '#000000', detail: '#000000', accent: '#FFFFFF' }
          : { fill: '#000000', stroke: '#FFFFFF', detail: '#FFFFFF', accent: '#000000' };
      case 'premium-tournament':
        return isWhite
          ? { fill: '#FAF6EE', stroke: '#1E242B', detail: '#C9A24E', accent: '#EFE4CE' }
          : { fill: '#1E242B', stroke: '#0B0D10', detail: '#C9A24E', accent: '#333C47' };
      case 'minimalist':
        return isWhite
          ? { fill: '#FFFFFF', stroke: '#18181B', detail: '#52525B', accent: '#E4E4E7' }
          : { fill: '#18181B', stroke: '#F4F4F5', detail: '#D4D4D8', accent: '#3F3F46' };
      case 'modern':
        return isWhite
          ? { fill: '#F4F4F5', stroke: '#18181B', detail: '#52525B', accent: '#D4D4D8' }
          : { fill: '#27272A', stroke: '#09090B', detail: '#E4E4E7', accent: '#52525B' };
      default: // classic-staunton
        return isWhite
          ? { fill: '#FFFFFF', stroke: '#171717', detail: '#404040', accent: '#E5E5E5' }
          : { fill: '#1F2328', stroke: '#09090B', detail: '#D4D4D8', accent: '#374151' };
    }
  }, [color, pieceSet]);

  const sw =
    pieceSet === 'high-contrast'
      ? 2.6
      : pieceSet === 'minimalist'
      ? 1.6
      : pieceSet === 'wooden'
      ? 2.0
      : 1.8;

  // Render genuinely distinct SVG silhouettes & structural details per PieceSetId
  if (pieceSet === 'minimalist') {
    return (
      <svg viewBox="0 0 45 45" className="w-[80%] h-[80%] select-none" aria-hidden="true">
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          {type === 'p' && (
            <>
              <circle cx="22.5" cy="14" r="5" />
              <path d="M16 34h13l-2.5-12h-8L16 34z" />
              <rect x="13" y="34" width="19" height="4" rx="1.5" />
            </>
          )}
          {type === 'r' && (
            <>
              <rect x="13" y="10" width="19" height="6" rx="1" />
              <rect x="15" y="16" width="15" height="17" />
              <rect x="11" y="33" width="23" height="5" rx="1.5" />
            </>
          )}
          {type === 'n' && (
            <>
              <path d="M15 34L17 16L27 10L31 15L23 20L29 34Z" />
              <rect x="12" y="34" width="21" height="4" rx="1.5" />
            </>
          )}
          {type === 'b' && (
            <>
              <circle cx="22.5" cy="9" r="2.5" />
              <path d="M22.5 12L15 33h15L22.5 12z" />
              <path d="M20 20l5 5" stroke={palette.detail} />
              <rect x="12" y="33" width="21" height="5" rx="1.5" />
            </>
          )}
          {type === 'q' && (
            <>
              <path d="M12 14l5 10 5.5-13 5.5 13 5-10-3 19H15l-3-19z" />
              <circle cx="22.5" cy="9" r="2.2" />
              <rect x="12" y="33" width="21" height="5" rx="1.5" />
            </>
          )}
          {type === 'k' && (
            <>
              <path d="M22.5 7v7M19 10.5h7" stroke={palette.stroke} />
              <path d="M14 17h17l-2 16H16l-2-16z" />
              <rect x="12" y="33" width="21" height="5" rx="1.5" />
            </>
          )}
        </g>
      </svg>
    );
  }

  if (pieceSet === 'modern') {
    return (
      <svg viewBox="0 0 45 45" className="w-[82%] h-[82%] select-none" aria-hidden="true">
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinejoin="miter">
          {type === 'p' && (
            <>
              <polygon points="22.5,9 28,17 17,17" />
              <polygon points="18,19 27,19 30,33 15,33" />
              <polygon points="11,33 34,33 36,39 9,39" />
            </>
          )}
          {type === 'r' && (
            <>
              <polygon points="11,9 16,9 16,13 20,13 20,9 25,9 25,13 29,13 29,9 34,9 34,17 11,17" />
              <polygon points="14,17 31,17 32,33 13,33" />
              <polygon points="10,33 35,33 36,39 9,39" />
            </>
          )}
          {type === 'n' && (
            <>
              <polygon points="13,34 15,18 22,9 34,14 29,21 23,20 29,34" />
              <line x1="21" y1="15" x2="25" y2="15" stroke={palette.detail} strokeWidth="2" />
              <polygon points="10,34 35,34 36,39 9,39" />
            </>
          )}
          {type === 'b' && (
            <>
              <polygon points="22.5,7 26,11 22.5,14 19,11" />
              <polygon points="22.5,14 31,26 27,33 18,33 14,26" />
              <line x1="19" y1="22" x2="26" y2="27" stroke={palette.detail} strokeWidth="1.6" />
              <polygon points="10,33 35,33 36,39 9,39" />
            </>
          )}
          {type === 'q' && (
            <>
              <polygon points="8,13 15,24 19,10 22.5,23 26,10 30,24 37,13 33,33 12,33" />
              <polygon points="10,33 35,33 36,39 9,39" />
            </>
          )}
          {type === 'k' && (
            <>
              <path d="M22.5 6v8M18.5 10h8" stroke={palette.stroke} strokeWidth="2.2" />
              <polygon points="13,15 32,15 34,25 30,33 15,33 11,25" />
              <polygon points="10,33 35,33 36,39 9,39" />
            </>
          )}
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 45 45"
      className={`w-[82%] h-[82%] select-none ${
        pieceSet === 'high-contrast'
          ? ''
          : pieceSet === 'metallic'
          ? 'drop-shadow-[0_2px_3px_rgba(15,23,42,0.45)]'
          : 'drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)]'
      }`}
      aria-hidden="true"
    >
      {type === 'p' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" />
          {pieceSet === 'wooden' && (
            <path d="M16 34c4-1 9-1 13 0M17.5 21h10" fill="none" stroke={palette.detail} strokeWidth="1.2" />
          )}
          {pieceSet === 'metallic' && (
            <path d="M18 19l1.5 15M25.5 19l1.5 15" fill="none" stroke={palette.detail} strokeWidth="1.2" />
          )}
          {pieceSet === 'premium-tournament' && (
            <path d="M14 36h17M18 26.5h9" fill="none" stroke={palette.detail} strokeWidth="1.4" />
          )}
          {pieceSet === 'high-contrast' && (
            <circle cx="22.5" cy="13" r="1.4" fill={palette.detail} stroke="none" />
          )}
        </g>
      )}

      {type === 'r' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path d="M11 14h23" fill="none" stroke={palette.detail} strokeWidth="1.3" />
          {pieceSet === 'wooden' && (
            <path d="M16 20v7M22.5 20v7M29 20v7" fill="none" stroke={palette.detail} strokeWidth="1.1" />
          )}
          {pieceSet === 'metallic' && (
            <path d="M15 23h15" fill="none" stroke={palette.detail} strokeWidth="1.5" />
          )}
          {pieceSet === 'premium-tournament' && (
            <rect x="13" y="34" width="19" height="1.5" fill={palette.detail} stroke="none" />
          )}
        </g>
      )}

      {type === 'n' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          <circle cx="15" cy="15.5" r="1.2" fill={palette.detail} stroke="none" />
          {pieceSet === 'wooden' && (
            <path d="M27 14c4 4 6 11 6 20" fill="none" stroke={palette.detail} strokeWidth="1.2" />
          )}
          {pieceSet === 'metallic' && (
            <path d="M22 12l7 6-4 7" fill="none" stroke={palette.detail} strokeWidth="1.3" />
          )}
          {pieceSet === 'premium-tournament' && (
            <path d="M16 37h21" fill="none" stroke={palette.detail} strokeWidth="1.6" />
          )}
        </g>
      )}

      {type === 'b' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke={palette.detail} strokeWidth="1.4" />
          {pieceSet === 'wooden' && (
            <path d="M22.5 12c-3 4-3 9 0 13" fill="none" stroke={palette.detail} strokeWidth="1.1" />
          )}
          {pieceSet === 'premium-tournament' && (
            <circle cx="22.5" cy="8" r="1.1" fill={palette.detail} stroke="none" />
          )}
        </g>
      )}

      {type === 'q' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="12" r="2.2" />
          <circle cx="14" cy="9" r="2.2" />
          <circle cx="22.5" cy="8" r="2.2" />
          <circle cx="31" cy="9" r="2.2" />
          <circle cx="39" cy="12" r="2.2" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke={palette.detail} strokeWidth="1.4" />
          {pieceSet === 'premium-tournament' && (
            <circle cx="22.5" cy="8" r="1.2" fill={palette.detail} stroke="none" />
          )}
        </g>
      )}

      {type === 'k' && (
        <g fill={palette.fill} stroke={palette.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 11.63V6M20 8h5" fill="none" stroke={palette.stroke} strokeWidth={sw} />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke={palette.detail} strokeWidth="1.4" />
          {pieceSet === 'premium-tournament' && (
            <circle cx="22.5" cy="8" r="1.3" fill={palette.detail} stroke="none" />
          )}
        </g>
      )}
    </svg>
  );
};

interface ChessBoardProps {
  fen: string;
  boardTheme: BoardThemeId;
  customLight?: string;
  customDark?: string;
  pieceSet: PieceSetId;
  showCoordinates?: boolean;
  highlightLastMove?: boolean;
  lastMoveUci?: string;
  flipped?: boolean;
  showLegalMovesFor?: Square | null;
  onSquareClick?: (sq: Square) => void;
  evalCp?: number;
  showEvalBar?: boolean;
  compact?: boolean;
  boardLabel?: string;
  liveAnnouncement?: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  boardTheme,
  customLight,
  customDark,
  pieceSet,
  showCoordinates = true,
  highlightLastMove = true,
  lastMoveUci,
  flipped = false,
  showLegalMovesFor = null,
  onSquareClick,
  evalCp = 0,
  showEvalBar = false,
  compact = false,
  boardLabel = 'Chessboard position',
  liveAnnouncement,
}) => {
  const theme = useMemo(() => {
    const base = BOARD_THEMES[boardTheme] ?? BOARD_THEMES.walnut;
    if (boardTheme === 'custom' && customLight && customDark) {
      return { ...base, light: customLight, dark: customDark };
    }
    return base;
  }, [boardTheme, customLight, customDark]);

  const { boardGrid, inCheckKingSq, legalTargets } = useMemo(() => {
    const chess = new Chess(fen);
    const grid = chess.board();
    let kingSq: string | null = null;
    if (chess.inCheck()) {
      const turn = chess.turn();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const cell = grid[r][c];
          if (cell && cell.type === 'k' && cell.color === turn) {
            kingSq = cell.square;
          }
        }
      }
    }
    const targets = new Set<string>();
    if (showLegalMovesFor) {
      const moves = chess.moves({ square: showLegalMovesFor, verbose: true });
      for (const m of moves) targets.add(m.to);
    }
    return { boardGrid: grid, inCheckKingSq: kingSq, legalTargets: targets };
  }, [fen, showLegalMovesFor]);

  const [focusedSq, setFocusedSq] = useState<Square>(() => getDefaultFocusSquare(flipped));
  const squareRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setFocusedSq((cur) => cur || getDefaultFocusSquare(flipped));
  }, [flipped]);

  const lastFrom = lastMoveUci && lastMoveUci.length >= 4 ? lastMoveUci.slice(0, 2) : null;
  const lastTo = lastMoveUci && lastMoveUci.length >= 4 ? lastMoveUci.slice(2, 4) : null;

  const whitePct = useMemo(() => {
    const clamped = Math.max(-800, Math.min(800, evalCp));
    return 50 + (clamped / 800) * 46;
  }, [evalCp]);

  const evalLabel = useMemo(() => {
    if (Math.abs(evalCp) > 15000) return evalCp > 0 ? '+M' : '-M';
    const pawns = (evalCp / 100).toFixed(1);
    return evalCp > 0 ? `+${pawns}` : pawns;
  }, [evalCp]);

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  const handleSquareKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, sqName: Square) => {
    const navKeys: GridNavKey[] = [
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
    ];
    if (navKeys.includes(e.key as GridNavKey)) {
      e.preventDefault();
      const nextSq = moveGridSquare(sqName, e.key as GridNavKey, flipped);
      setFocusedSq(nextSq);
      squareRefs.current[nextSq]?.focus();
    }
  };

  return (
    <div className="flex items-stretch gap-2 select-none" data-testid="chessboard-container">
      {liveAnnouncement && (
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
      )}

      {showEvalBar && (
        <div
          className={`${compact ? 'w-4' : 'w-6'} rounded-sm overflow-hidden border border-neutral-300 dark:border-neutral-700 bg-neutral-900 flex flex-col justify-end relative shrink-0`}
          aria-label={`Engine evaluation ${evalLabel}`}
        >
          <div
            className="w-full bg-neutral-100 transition-transform duration-300 ease-out origin-bottom"
            style={{ height: `${flipped ? 100 - whitePct : whitePct}%` }}
          />
          {!compact && (
            <span
              className={`absolute left-0 right-0 text-center text-[9px] font-mono-tabular font-semibold ${
                whitePct > 55 ? 'bottom-1 text-neutral-900' : 'top-1 text-neutral-100'
              }`}
            >
              {evalLabel}
            </span>
          )}
        </div>
      )}

      <div
        role="grid"
        aria-label={boardLabel}
        aria-readonly="true"
        className="w-full aspect-square grid grid-cols-8 grid-rows-8 rounded-sm overflow-hidden shadow-sm"
        style={{ border: `2px solid ${theme.border}` }}
      >
        {displayRanks.map((rankLabel, rVisualIdx) => (
          <div key={rankLabel} role="row" style={{ display: 'contents' }}>
            {displayFiles.map((fileLabel, fVisualIdx) => {
              const rankIdx = RANKS.indexOf(rankLabel);
              const fileIdx = FILES.indexOf(fileLabel);
              const isLight = (rankIdx + fileIdx) % 2 === 0;
              const sqName = `${fileLabel}${rankLabel}` as Square;
              const cell = boardGrid[rankIdx]?.[fileIdx] ?? null;

              const isLast = highlightLastMove && (sqName === lastFrom || sqName === lastTo);
              const isCheck = inCheckKingSq === sqName;
              const isLegalTarget = legalTargets.has(sqName);
              const isSelected = showLegalMovesFor === sqName;
              const isTabStop = focusedSq === sqName;

              return (
                <button
                  key={sqName}
                  ref={(el) => {
                    squareRefs.current[sqName] = el;
                  }}
                  type="button"
                  role="gridcell"
                  tabIndex={isTabStop ? 0 : -1}
                  aria-selected={isSelected}
                  onFocus={() => setFocusedSq(sqName)}
                  onKeyDown={(e) => handleSquareKeyDown(e, sqName)}
                  onClick={() => {
                    setFocusedSq(sqName);
                    onSquareClick?.(sqName);
                  }}
                  aria-label={`Square ${sqName}, ${
                    cell
                      ? `${cell.color === 'w' ? 'White' : 'Black'} ${getPieceFullName(cell.type)}`
                      : 'empty'
                  }${isCheck ? ', in check' : ''}`}
                  className="relative flex items-center justify-center p-0 m-0 border-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-amber-500 cursor-pointer"
                  style={{
                    backgroundColor: isLight ? theme.light : theme.dark,
                  }}
                >
                  {isLast && (
                    <span
                      className="absolute inset-0 pointer-events-none"
                      style={{ backgroundColor: theme.lastMove }}
                    />
                  )}
                  {isSelected && (
                    <span className="absolute inset-0 pointer-events-none ring-2 ring-inset ring-amber-400" />
                  )}
                  {isCheck && (
                    <span
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(220,38,38,0.85) 0%, rgba(220,38,38,0.35) 55%, transparent 75%)',
                      }}
                    />
                  )}

                  {showCoordinates && fVisualIdx === 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-0.5 left-1 font-mono-tabular leading-none pointer-events-none ${
                        compact ? 'text-[8px]' : 'text-[10px]'
                      } font-semibold`}
                      style={{ color: isLight ? theme.dark : theme.light }}
                    >
                      {rankLabel}
                    </span>
                  )}
                  {showCoordinates && rVisualIdx === 7 && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0.5 right-1 font-mono-tabular leading-none pointer-events-none ${
                        compact ? 'text-[8px]' : 'text-[10px]'
                      } font-semibold`}
                      style={{ color: isLight ? theme.dark : theme.light }}
                    >
                      {fileLabel}
                    </span>
                  )}

                  {cell && <ChessPieceSvg type={cell.type} color={cell.color} pieceSet={pieceSet} />}

                  {isLegalTarget && (
                    <span
                      className={`absolute pointer-events-none rounded-full ${
                        cell
                          ? 'inset-1 border-2 border-amber-500/80'
                          : 'w-2.5 h-2.5 bg-neutral-900/35 dark:bg-amber-400/55'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CapturedPiecesStrip: React.FC<{
  fen: string;
  side: 'w' | 'b';
  pieceSet: PieceSetId;
}> = ({ fen, side, pieceSet }) => {
  const { capturedByWhite, capturedByBlack, materialDiff } = useMemo(
    () => getCapturedPiecesFromFen(fen),
    [fen]
  );

  const pieces = side === 'w' ? capturedByWhite : capturedByBlack;
  const advantage = side === 'w' ? materialDiff : -materialDiff;
  const victimColor = side === 'w' ? 'b' : 'w';

  return (
    <div className="flex items-center gap-1 min-h-[20px]">
      <div className="flex items-center -space-x-1.5">
        {pieces.map((p, idx) => (
          <div key={`${p}_${idx}`} className="w-4 h-4">
            <ChessPieceSvg type={p} color={victimColor} pieceSet={pieceSet} />
          </div>
        ))}
      </div>
      {advantage > 0 && (
        <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-neutral-400 ml-1">
          +{advantage}
        </span>
      )}
    </div>
  );
};
