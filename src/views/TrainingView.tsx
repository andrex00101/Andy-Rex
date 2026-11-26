import React, { useMemo, useState } from 'react';
import { Square } from 'chess.js';
import { BookOpen, Sparkles, Target, UserPlus } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { ChessBoard } from '../components/ChessBoard';
import { getBoardSizeClass } from '../components/chessBoardUtils';
import { engineWorkerClient } from '../engine/workerClient';
import { PlayerAttributes } from '../types/chess';

const TRAINING_MODULES: Array<{ focus: keyof PlayerAttributes; label: string; desc: string }> = [
  { focus: 'tactical', label: 'Tactical Calculation', desc: 'Sharpen combinations and blunder resistance' },
  { focus: 'openingPrep', label: 'Opening Theory', desc: 'Expand ECO repertoire & rival counter-lines' },
  { focus: 'endgame', label: 'Endgame Technique', desc: 'Improve king activity & conversion accuracy' },
  { focus: 'positional', label: 'Positional Strategy', desc: 'Strengthen prophylaxis & structure judgment' },
  { focus: 'timeManagement', label: 'Clock Discipline', desc: 'Reduce time-trouble errors in Rapid/Blitz' },
  { focus: 'defensiveDiscipline', label: 'Defensive Resilience', desc: 'Hold difficult positions & fortress endgames' },
];

export const TrainingView: React.FC = () => {
  const {
    world,
    settings,
    trainPlayer,
    addYouthProspects,
    showToast,
  } = useUniverse();

  const [selectedId, setSelectedId] = useState<string>(world.players[0]?.id ?? '');
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [inspectSq, setInspectSq] = useState<Square | null>(null);
  const [challengeStatus, setChallengeStatus] = useState<'idle' | 'testing' | 'solved' | 'wrong'>('idle');
  const [aiAttemptMove, setAiAttemptMove] = useState<string | null>(null);

  const activePlayer = world.players.find((p) => p.id === selectedId) ?? world.players[0];
  const challenge = world.challenges[challengeIdx] ?? null;

  const playerMap = useMemo(() => new Map(world.players.map((p) => [p.id, p])), [world.players]);

  const handleTestSelectedAi = async () => {
    if (!challenge || !activePlayer || challengeStatus === 'testing') return;
    setChallengeStatus('testing');
    setAiAttemptMove(null);
    const decision = await engineWorkerClient.chooseMoveAsync({
      fen: challenge.fen,
      sanHistory: [],
      player: activePlayer,
      strengthScale: settings.defaultAiStrengthScale,
      timeLimitMs: 350,
      timeControlCategory: 'Classical',
      performanceMode: settings.performanceMode,
    });
    setAiAttemptMove(decision.moveSan);
    if (decision.moveSan === challenge.bestMoveSan) {
      setChallengeStatus('solved');
      showToast(`${activePlayer.name} found ${decision.moveSan}!`);
    } else {
      setChallengeStatus('wrong');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Chess Academy, Adaptation & Tactical Lab
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Train AI competencies, inspect personal weakness reports, scout youth prospects, and solve tactics mined from real games
          </p>
        </div>
        <button
          type="button"
          onClick={() => addYouthProspects(3)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Scout 3 Youth Prospects
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Academy Training & Scouting */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C9A24E]" />
                Academy Training Programme
              </h2>
              <select
                aria-label="Select AI player to train"
                value={activePlayer?.id ?? ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs max-w-[200px]"
              >
                {world.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.ratings.classical})
                  </option>
                ))}
              </select>
            </div>

            {activePlayer && (
              <>
                <div className="p-3.5 rounded border border-neutral-200 dark:border-neutral-800 text-xs space-y-1.5">
                  <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                    Development Recommendation: {activePlayer.development.recommendedTraining}
                  </div>
                  <div className="text-neutral-500">
                    Potential Ceiling: {activePlayer.development.potentialRating} · Current Form:{' '}
                    {activePlayer.development.form >= 0 ? `+${activePlayer.development.form}` : activePlayer.development.form}
                  </div>
                  {activePlayer.development.identifiedWeaknesses.length > 0 && (
                    <div className="text-amber-600 dark:text-amber-400">
                      Weaknesses: {activePlayer.development.identifiedWeaknesses.join(' · ')}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {TRAINING_MODULES.map((mod) => (
                    <button
                      key={mod.focus}
                      type="button"
                      onClick={() => trainPlayer(activePlayer.id, mod.focus)}
                      className="text-left p-3 rounded border border-neutral-200 dark:border-neutral-800 hover:border-neutral-900 dark:hover:border-[#C9A24E] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{mod.label}</span>
                        <span className="font-mono-tabular">{activePlayer.attributes[mod.focus]}</span>
                      </div>
                      <div className="text-[11px] text-neutral-500 mt-0.5">{mod.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3">
                  <div className="text-xs font-semibold mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#C9A24E]" />
                    Recent Training & Adaptation Log
                  </div>
                  {activePlayer.development.trainingHistory.length === 0 ? (
                    <p className="text-xs text-neutral-500">No manual academy sessions logged yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                      {activePlayer.development.trainingHistory.slice(0, 6).map((tr) => (
                        <div key={tr.id} className="text-neutral-600 dark:text-neutral-300">
                          S{tr.season} · {tr.notes} ({tr.coachName})
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Opponent Scouting Summary */}
          {activePlayer && Object.values(activePlayer.memories).length > 0 && (
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold">Opponent Scouting Dossiers</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
                {Object.values(activePlayer.memories).map((mem) => (
                  <div key={mem.opponentId} className="border-b border-neutral-100 dark:border-neutral-800 pb-2 last:border-0">
                    <div className="font-semibold">
                      vs {playerMap.get(mem.opponentId)?.name} ({mem.wins}-{mem.draws}-{mem.losses})
                    </div>
                    <div className="text-neutral-500">{mem.tacticalVulnerabilityNote}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Tactical Challenges Mined from Real Archived Games */}
        <div className="lg:col-span-6 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Target className="w-4 h-4 text-[#C9A24E]" />
              Tactical Challenges (Mined from Match Archives)
            </h2>
            {world.challenges.length > 0 && (
              <span className="text-xs font-mono-tabular text-neutral-500">
                {challengeIdx + 1} / {world.challenges.length}
              </span>
            )}
          </div>

          {!challenge ? (
            <div className="py-10 text-center text-xs text-neutral-500 leading-relaxed">
              No tactical blunder-punishment puzzles extracted yet. Simulate tournament games so the academy extracts real tactical moments from archived matches.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-neutral-600 dark:text-neutral-300">
                <span className="font-semibold">
                  {challenge.whiteName} vs {challenge.blackName}
                </span>{' '}
                · {challenge.tournamentName} (S{challenge.season}) ·{' '}
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {challenge.sideToMove === 'w' ? 'White' : 'Black'} to move and punish {challenge.blunderMoveSan}
                </span>
              </div>

              <div className={`w-full ${getBoardSizeClass(settings.boardSize)} mx-auto`}>
                <ChessBoard
                  fen={challenge.fen}
                  boardTheme={settings.boardTheme}
                  customLight={settings.customBoardLight}
                  customDark={settings.customBoardDark}
                  pieceSet={settings.pieceSet}
                  showCoordinates={settings.showCoordinates}
                  flipped={challenge.sideToMove === 'b'}
                  showLegalMovesFor={inspectSq}
                  onSquareClick={(sq) => setInspectSq((prev) => (prev === sq ? null : sq))}
                  boardLabel={`Tactical challenge: ${challenge.whiteName} vs ${challenge.blackName}`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                <div>
                  {challengeStatus === 'testing' && (
                    <span className="text-neutral-500">
                      {activePlayer?.name} is calculating tactical candidate lines...
                    </span>
                  )}
                  {challengeStatus === 'solved' && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Best Refutation: {challenge.bestMoveSan} (+{(challenge.evalSwingCp / 100).toFixed(1)} swing)
                      {aiAttemptMove ? ` · Found by ${activePlayer?.name}` : ''}
                    </span>
                  )}
                  {challengeStatus === 'wrong' && (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      {activePlayer?.name} chose {aiAttemptMove}; engine best was {challenge.bestMoveSan}.
                    </span>
                  )}
                  {challengeStatus === 'idle' && (
                    <span className="text-neutral-500">
                      Test {activePlayer?.name ?? 'selected AI'} on this archived blunder or reveal the engine line.
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={challengeStatus === 'testing'}
                    onClick={() => void handleTestSelectedAi()}
                    className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer disabled:opacity-50"
                  >
                    Test Selected AI
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiAttemptMove(null);
                      setChallengeStatus('solved');
                      showToast(`Engine Refutation: ${challenge.bestMoveSan}`);
                    }}
                    className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                  >
                    Reveal Best Line
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeIdx((i) => (i + 1) % world.challenges.length);
                      setChallengeStatus('idle');
                      setAiAttemptMove(null);
                      setInspectSq(null);
                    }}
                    className="px-3 py-1.5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-semibold cursor-pointer"
                  >
                    Next Challenge
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
