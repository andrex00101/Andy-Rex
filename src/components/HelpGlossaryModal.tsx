import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { CHESS_GLOSSARY } from './GlossaryHint';

interface TourStep {
  title: string;
  subtitle: string;
  body: string;
  actionLabel?: string;
  targetSection?:
    | 'dashboard'
    | 'tournaments'
    | 'live'
    | 'teams'
    | 'rivalries'
    | 'settings';
}

const TOUR_STEPS: TourStep[] = [
  {
    title: 'Welcome, Tournament Commissioner',
    subtitle: 'Step 1 of 5 · Pure AI vs AI Federation',
    body: 'You govern the calendar, clubs, rosters, and competitions—while local chess engines play every game autonomously. Zero human piece control, zero external network calls, and automatic offline IndexedDB saves.',
    targetSection: 'dashboard',
  },
  {
    title: 'Build Custom Championships',
    subtitle: 'Step 2 of 5 · Flexible Formats & Previews',
    body: 'Open Tournaments to organize Swiss, Round Robin, Double Elimination, Multi-Stage, or Team Championships. Preview Round 1 pairings, configure tiebreaks, and hand-pick entrants before launching.',
    actionLabel: 'View Tournaments',
    targetSection: 'tournaments',
  },
  {
    title: 'Broadcast & Spectator Room',
    subtitle: 'Step 3 of 5 · Real Engine Play & Analysis',
    body: 'Watch single featured boards or up to 8 concurrent games in Multi-Board mode. Adjust simulation speed, pause anytime, or inspect completed PGNs and move-by-move evaluations in Game Archives.',
    actionLabel: 'Open Live Room',
    targetSection: 'live',
  },
  {
    title: 'Clubs, Lineups & Rivalries',
    subtitle: 'Step 4 of 5 · Contracts & Organic History',
    body: 'Reorder club boards, assign team captains, scout youth prospects, or pin developing rivalries to your Commissioner Desk. Every rating shift and rivalry stems strictly from completed official games.',
    actionLabel: 'Explore AI Teams',
    targetSection: 'teams',
  },
  {
    title: 'Your Comfort & Offline Settings',
    subtitle: 'Step 5 of 5 · Sensory, Accessibility & PWA',
    body: 'Customize 8 board themes, 7 distinct piece sets, Quiet Mode, High Contrast, Reduced Motion, and JSON universe backups anytime in Settings.',
    actionLabel: 'Open Settings',
    targetSection: 'settings',
  },
];

interface HelpGlossaryModalProps {
  open: boolean;
  initialTab?: 'tour' | 'glossary';
  onClose: (markCompleted?: boolean) => void;
  onNavigate?: (
    section: 'dashboard' | 'tournaments' | 'live' | 'teams' | 'rivalries' | 'settings'
  ) => void;
}

export const HelpGlossaryModal: React.FC<HelpGlossaryModalProps> = ({
  open,
  initialTab = 'tour',
  onClose,
  onNavigate,
}) => {
  const [tab, setTab] = useState<'tour' | 'glossary'>(initialTab);
  const [stepIdx, setStepIdx] = useState(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setStepIdx(0);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

    const focusTimer = window.setTimeout(() => {
      const closeBtn = dialogRef.current?.querySelector<HTMLElement>('[data-close-modal="true"]');
      closeBtn?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose(true);
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-glossary-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(true);
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-2xl rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 id="help-glossary-title" className="font-display text-lg font-semibold">
              Commissioner Guide & Chess Glossary
            </h2>
          </div>
          <button
            type="button"
            data-close-modal="true"
            onClick={() => onClose(true)}
            aria-label="Close guide"
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 flex gap-2 border-b border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => setTab('tour')}
            className={`inline-flex items-center gap-1.5 pb-2.5 px-1 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'tour'
                ? 'border-neutral-900 dark:border-[#C9A24E] text-neutral-900 dark:text-[#C9A24E]'
                : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            5-Step Tour
          </button>
          <button
            type="button"
            onClick={() => setTab('glossary')}
            className={`inline-flex items-center gap-1.5 pb-2.5 px-1 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'glossary'
                ? 'border-neutral-900 dark:border-[#C9A24E] text-neutral-900 dark:text-[#C9A24E]'
                : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Chess & Federation Glossary
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {tab === 'tour' ? (
            <div className="space-y-5">
              <div className="flex items-center gap-1.5">
                {TOUR_STEPS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Jump to tour step ${idx + 1}`}
                    onClick={() => setStepIdx(idx)}
                    className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                      idx <= stepIdx
                        ? 'bg-neutral-900 dark:bg-[#C9A24E]'
                        : 'bg-neutral-200 dark:bg-neutral-800'
                    }`}
                  />
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-mono-tabular uppercase tracking-wide text-[#C9A24E]">
                  {step.subtitle}
                </div>
                <h3 className="font-display text-xl font-semibold text-neutral-900 dark:text-neutral-100">
                  {step.title}
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {step.body}
                </p>
              </div>

              {step.actionLabel && step.targetSection && onNavigate && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(step.targetSection!);
                      onClose(true);
                    }}
                    className="px-3.5 py-2 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    {step.actionLabel}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(CHESS_GLOSSARY).map(([key, item]) => (
                <div
                  key={key}
                  className="p-3.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 space-y-1"
                >
                  <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    {item.title}
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 bg-neutral-50 dark:bg-[#111315]">
          <button
            type="button"
            onClick={() => onClose(true)}
            className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 cursor-pointer"
          >
            {tab === 'tour' ? 'Skip Tour' : 'Close'}
          </button>

          {tab === 'tour' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
              {stepIdx < TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onClose(true)}
                  className="px-4 py-1.5 rounded bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] text-xs font-semibold cursor-pointer"
                >
                  Finish Tour
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
