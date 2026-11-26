import React, { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

export const CHESS_GLOSSARY: Record<string, { title: string; summary: string }> = {
  swiss: {
    title: 'Swiss System',
    summary:
      'Pairs players with matching scores each round without repeating opponents, balancing White and Black games across a fixed round count.',
  },
  'round-robin': {
    title: 'Round Robin & Double Round Robin',
    summary:
      'Every entrant faces every other entrant once (or twice—once with White and once with Black—in Double Round Robin).',
  },
  'double-elimination': {
    title: 'Double Elimination',
    summary:
      'Two-bracket knockout where one loss moves a player to the Losers Bracket and two losses eliminate. A Grand Final Reset triggers if the Losers Bracket winner wins the first final.',
  },
  'elo-glicko': {
    title: 'Elo vs. Glicko-2',
    summary:
      'Elo adjusts rating based strictly on expected vs. actual score. Glicko-2 also tracks Rating Deviation (RD) and volatility so inactive or unproven players adjust faster.',
  },
  rd: {
    title: 'Rating Deviation (RD)',
    summary:
      'Measures confidence in a player’s rating under Glicko-2. High RD means wider swings; regular play lowers RD.',
  },
  byes: {
    title: 'Byes',
    summary:
      'When an odd number of active entrants remain, the lowest-ranked unbye’d entrant receives a 1.0-point Bye for that round.',
  },
  tiebreaks: {
    title: 'Tiebreaks (Buchholz & Sonneborn-Berger)',
    summary:
      'Buchholz sums all opponents’ final scores. Sonneborn-Berger sums the scores of defeated opponents plus half the scores of drawn opponents.',
  },
  withdrawals: {
    title: 'Withdrawals & Disqualifications',
    summary:
      'Withdrawn or disqualified players cease receiving future pairings; already completed games stay in the historical record.',
  },
  rivalries: {
    title: 'Natural Rivalries',
    summary:
      'Emerge organically from real Head-to-Head games, finals meetings, close scorelines, and win streaks—never scripted.',
  },
  'expected-score': {
    title: 'Pre-Match Expected Score',
    summary:
      'A pre-game statistical forecast derived from rating gap, head-to-head history, and opening preparation before live engine moves begin.',
  },
  'team-board-points': {
    title: 'Team Match Points vs. Board Points',
    summary:
      'Clubs earn 2 match points for a team win (1 for draw). Total individual game points across all boards act as the primary tiebreak.',
  },
  'short-lineup': {
    title: 'Short Lineup Forfeits',
    summary:
      'If a club fields fewer active players than required boards in a Team Championship, uncovered lower boards record automatic 0–1 forfeits.',
  },
  divisions: {
    title: 'Federation Divisions',
    summary:
      'Premier World (Top 8), Division II (9–16), and Challengers (17+). Top 2 in Division II promote while bottom 2 relegate at season end.',
  },
  hof: {
    title: 'Hall of Fame Criteria',
    summary:
      'Awarded automatically to dominant champions peaking above 2680 Elo, or manually inducted by the Commissioner.',
  },
  'score-pct': {
    title: 'Score %',
    summary:
      'Total official points scored (Win = 1, Draw = 0.5) divided by completed official games.',
  },
};

interface GlossaryHintProps {
  termKey: keyof typeof CHESS_GLOSSARY;
  align?: 'left' | 'right';
}

export const GlossaryHint: React.FC<GlossaryHintProps> = ({ termKey, align = 'left' }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const popoverId = useId();
  const entry = CHESS_GLOSSARY[termKey];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  if (!entry) return null;

  return (
    <span ref={rootRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-label={`Explain ${entry.title}`}
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-[#C9A24E] cursor-pointer focus-visible:outline-2"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <div
          id={popoverId}
          role="note"
          className={`absolute top-full mt-1.5 z-40 w-64 p-3 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#181B20] shadow-lg text-left text-xs leading-relaxed text-neutral-700 dark:text-neutral-200 font-normal normal-case ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="font-semibold text-neutral-900 dark:text-neutral-100 mb-1">
            {entry.title}
          </div>
          <p>{entry.summary}</p>
        </div>
      )}
    </span>
  );
};
