import { Square } from 'chess.js';
import { UserSettings } from '../types/chess';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export function getBoardSizeClass(boardSize: UserSettings['boardSize'] | undefined): string {
  switch (boardSize) {
    case 'compact':
      return 'max-w-[360px]';
    case 'large':
      return 'max-w-[600px]';
    default:
      return 'max-w-[490px]';
  }
}

export function getPieceFullName(type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'): string {
  switch (type) {
    case 'p':
      return 'Pawn';
    case 'n':
      return 'Knight';
    case 'b':
      return 'Bishop';
    case 'r':
      return 'Rook';
    case 'q':
      return 'Queen';
    case 'k':
      return 'King';
  }
}

export type GridNavKey =
  | 'ArrowUp'
  | 'ArrowDown'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'Home'
  | 'End';

export function moveGridSquare(
  currentSq: Square,
  key: GridNavKey,
  flipped: boolean
): Square {
  const displayRanks = flipped ? [...RANKS].reverse() : [...RANKS];
  const displayFiles = flipped ? [...FILES].reverse() : [...FILES];

  const curFile = currentSq[0];
  const curRank = currentSq[1];
  let rIdx = displayRanks.indexOf(curRank as (typeof RANKS)[number]);
  let fIdx = displayFiles.indexOf(curFile as (typeof FILES)[number]);
  if (rIdx < 0) rIdx = 0;
  if (fIdx < 0) fIdx = 0;

  switch (key) {
    case 'ArrowUp':
      rIdx = Math.max(0, rIdx - 1);
      break;
    case 'ArrowDown':
      rIdx = Math.min(7, rIdx + 1);
      break;
    case 'ArrowLeft':
      fIdx = Math.max(0, fIdx - 1);
      break;
    case 'ArrowRight':
      fIdx = Math.min(7, fIdx + 1);
      break;
    case 'Home':
      fIdx = 0;
      break;
    case 'End':
      fIdx = 7;
      break;
  }

  return `${displayFiles[fIdx]}${displayRanks[rIdx]}` as Square;
}

export function getDefaultFocusSquare(flipped: boolean): Square {
  return flipped ? 'h8' : 'a1';
}
