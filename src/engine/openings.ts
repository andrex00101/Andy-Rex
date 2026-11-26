export interface OpeningLine {
  eco: string;
  name: string;
  moves: string[]; // SAN moves
  styleTags: Array<'Aggressive' | 'Positional' | 'Tactical' | 'Solid' | 'Gambit' | 'Hypermodern' | 'Universal'>;
  forColor: 'w' | 'b' | 'both';
}

export const OPENING_BOOK: OpeningLine[] = [
  { eco: 'C50', name: 'Italian Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], styleTags: ['Aggressive', 'Tactical', 'Universal'], forColor: 'w' },
  { eco: 'C53', name: 'Italian Game: Giuoco Piano', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3'], styleTags: ['Positional', 'Solid'], forColor: 'both' },
  { eco: 'C51', name: 'Evans Gambit', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'], styleTags: ['Aggressive', 'Gambit', 'Tactical'], forColor: 'w' },
  { eco: 'C60', name: 'Ruy Lopez (Spanish Opening)', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], styleTags: ['Positional', 'Universal'], forColor: 'w' },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'], styleTags: ['Solid', 'Positional'], forColor: 'b' },
  { eco: 'C88', name: 'Ruy Lopez: Closed Marshall', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'O-O', 'c3', 'd5'], styleTags: ['Aggressive', 'Tactical'], forColor: 'b' },
  { eco: 'C45', name: 'Scotch Game', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4'], styleTags: ['Aggressive', 'Tactical'], forColor: 'w' },
  { eco: 'C42', name: 'Petrov Defense', moves: ['e4', 'e5', 'Nf3', 'Nf6'], styleTags: ['Solid'], forColor: 'b' },
  { eco: 'C30', name: 'King\'s Gambit', moves: ['e4', 'e5', 'f4'], styleTags: ['Aggressive', 'Gambit'], forColor: 'w' },
  { eco: 'C25', name: 'Vienna Game', moves: ['e4', 'e5', 'Nc3'], styleTags: ['Aggressive', 'Tactical'], forColor: 'w' },
  { eco: 'B20', name: 'Sicilian Defense', moves: ['e4', 'c5'], styleTags: ['Aggressive', 'Tactical'], forColor: 'b' },
  { eco: 'B90', name: 'Sicilian Najdorf', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], styleTags: ['Aggressive', 'Tactical', 'Universal'], forColor: 'b' },
  { eco: 'B70', name: 'Sicilian Dragon', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'], styleTags: ['Aggressive', 'Tactical'], forColor: 'b' },
  { eco: 'B33', name: 'Sicilian Sveshnikov', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'], styleTags: ['Tactical', 'Aggressive'], forColor: 'b' },
  { eco: 'B23', name: 'Sicilian Closed', moves: ['e4', 'c5', 'Nc3', 'Nc6', 'g3'], styleTags: ['Positional', 'Solid'], forColor: 'w' },
  { eco: 'B22', name: 'Sicilian Alapin', moves: ['e4', 'c5', 'c3'], styleTags: ['Solid', 'Positional'], forColor: 'w' },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: ['e4', 'c6', 'd4', 'd5'], styleTags: ['Solid', 'Positional'], forColor: 'b' },
  { eco: 'B12', name: 'Caro-Kann Advance', moves: ['e4', 'c6', 'd4', 'd5', 'e5'], styleTags: ['Positional', 'Solid'], forColor: 'both' },
  { eco: 'C00', name: 'French Defense', moves: ['e4', 'e6', 'd4', 'd5'], styleTags: ['Solid', 'Positional'], forColor: 'b' },
  { eco: 'C11', name: 'French Winawer', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'], styleTags: ['Tactical', 'Aggressive'], forColor: 'b' },
  { eco: 'B07', name: 'Pirc Defense', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'], styleTags: ['Hypermodern', 'Tactical'], forColor: 'b' },
  { eco: 'B02', name: 'Alekhine Defense', moves: ['e4', 'Nf6'], styleTags: ['Hypermodern', 'Aggressive'], forColor: 'b' },
  { eco: 'B01', name: 'Scandinavian Defense', moves: ['e4', 'd5', 'exd5', 'Qxd5'], styleTags: ['Tactical', 'Solid'], forColor: 'b' },
  { eco: 'D06', name: 'Queen\'s Gambit', moves: ['d4', 'd5', 'c4'], styleTags: ['Positional', 'Universal'], forColor: 'w' },
  { eco: 'D30', name: 'Queen\'s Gambit Declined', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'], styleTags: ['Solid', 'Positional'], forColor: 'b' },
  { eco: 'D10', name: 'Slav Defense', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6'], styleTags: ['Solid', 'Positional'], forColor: 'b' },
  { eco: 'D20', name: 'Queen\'s Gambit Accepted', moves: ['d4', 'd5', 'c4', 'dxc4'], styleTags: ['Tactical', 'Universal'], forColor: 'b' },
  { eco: 'D02', name: 'London System', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'], styleTags: ['Solid', 'Positional'], forColor: 'w' },
  { eco: 'E00', name: 'Catalan Opening', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'], styleTags: ['Positional', 'Universal'], forColor: 'w' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], styleTags: ['Positional', 'Universal'], forColor: 'b' },
  { eco: 'E60', name: 'King\'s Indian Defense', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6'], styleTags: ['Aggressive', 'Tactical', 'Hypermodern'], forColor: 'b' },
  { eco: 'D80', name: 'Grünfeld Defense', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'], styleTags: ['Tactical', 'Hypermodern', 'Aggressive'], forColor: 'b' },
  { eco: 'A57', name: 'Benko Gambit', moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'], styleTags: ['Gambit', 'Aggressive'], forColor: 'b' },
  { eco: 'A80', name: 'Dutch Defense', moves: ['d4', 'f5'], styleTags: ['Aggressive', 'Hypermodern'], forColor: 'b' },
  { eco: 'A45', name: 'Trompowsky Attack', moves: ['d4', 'Nf6', 'Bg5'], styleTags: ['Tactical', 'Aggressive'], forColor: 'w' },
  { eco: 'A20', name: 'English Opening', moves: ['c4', 'e5', 'Nc3', 'Nf6'], styleTags: ['Positional', 'Hypermodern'], forColor: 'w' },
  { eco: 'A15', name: 'English Anglo-Indian', moves: ['c4', 'Nf6', 'Nc3', 'g6'], styleTags: ['Positional', 'Universal'], forColor: 'both' },
  { eco: 'A06', name: 'Réti Opening', moves: ['Nf3', 'd5', 'c4'], styleTags: ['Hypermodern', 'Positional'], forColor: 'w' },
  { eco: 'A04', name: 'King\'s Indian Attack', moves: ['Nf3', 'd5', 'g3', 'Nf6', 'Bg2'], styleTags: ['Positional', 'Hypermodern'], forColor: 'w' },
  { eco: 'A00', name: 'Bird\'s Opening', moves: ['f4', 'd5'], styleTags: ['Aggressive', 'Hypermodern'], forColor: 'w' },
];

export function classifyOpening(sanHistory: string[]): { eco: string; name: string } {
  let bestMatch: OpeningLine | null = null;
  let bestLen = 0;

  for (const line of OPENING_BOOK) {
    if (line.moves.length > sanHistory.length) continue;
    let matches = true;
    for (let i = 0; i < line.moves.length; i++) {
      if (line.moves[i] !== sanHistory[i]) {
        matches = false;
        break;
      }
    }
    if (matches && line.moves.length > bestLen) {
      bestLen = line.moves.length;
      bestMatch = line;
    }
  }

  if (bestMatch) {
    return { eco: bestMatch.eco, name: bestMatch.name };
  }

  if (sanHistory.length >= 1) {
    const first = sanHistory[0];
    if (first === 'e4') return { eco: 'B00', name: 'King\'s Pawn Opening' };
    if (first === 'd4') return { eco: 'A40', name: 'Queen\'s Pawn Opening' };
    if (first === 'c4') return { eco: 'A10', name: 'English Opening' };
    if (first === 'Nf3') return { eco: 'A04', name: 'Zukertort Opening' };
  }
  return { eco: 'A00', name: 'Uncommon Opening' };
}

export function pickBookMove(
  sanHistory: string[],
  legalSans: string[],
  preferredEcos: string[],
  counterEco?: string,
  creativity = 50,
  rng: () => number = Math.random
): string | null {
  const ply = sanHistory.length;
  const candidates: Array<{ move: string; weight: number }> = [];

  for (const line of OPENING_BOOK) {
    if (line.moves.length <= ply) continue;
    let prefixMatch = true;
    for (let i = 0; i < ply; i++) {
      if (line.moves[i] !== sanHistory[i]) {
        prefixMatch = false;
        break;
      }
    }
    if (!prefixMatch) continue;
    const nextMove = line.moves[ply];
    if (!legalSans.includes(nextMove)) continue;

    let weight = 1;
    if (preferredEcos.includes(line.eco)) weight += 5;
    if (counterEco && line.eco === counterEco) weight += 12;
    if (creativity > 65 && (line.styleTags.includes('Gambit') || line.styleTags.includes('Hypermodern'))) {
      weight += 3;
    }
    const existing = candidates.find((c) => c.move === nextMove);
    if (existing) {
      existing.weight += weight;
    } else {
      candidates.push({ move: nextMove, weight });
    }
  }

  if (candidates.length === 0) return null;
  const total = candidates.reduce((acc, c) => acc + c.weight, 0);
  let r = rng() * total;
  for (const c of candidates) {
    r -= c.weight;
    if (r <= 0) return c.move;
  }
  return candidates[0].move;
}
