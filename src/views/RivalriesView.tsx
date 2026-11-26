import React, { useMemo, useState } from 'react';
import { Flame, Pin, Swords } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { deriveAllRivalries, deriveHeadToHead } from '../simulation/universe';
import { GlossaryHint } from '../components/GlossaryHint';

export const RivalriesView: React.FC = () => {
  const {
    world,
    settings,
    togglePinnedRivalry,
    setSelectedGameId,
    setActiveSection,
  } = useUniverse();

  const pinnedSet = useMemo(
    () => new Set(settings.pinnedRivalryIds ?? []),
    [settings.pinnedRivalryIds]
  );

  const rivalries = useMemo(
    () => deriveAllRivalries(world.players, world.games),
    [world.players, world.games]
  );

  const [playerAId, setPlayerAId] = useState<string>(world.players[0]?.id ?? '');
  const [playerBId, setPlayerBId] = useState<string>(world.players[1]?.id ?? '');

  const playerMap = useMemo(() => new Map(world.players.map((p) => [p.id, p])), [world.players]);

  const activeH2H = useMemo(() => {
    const pA = playerMap.get(playerAId);
    const pB = playerMap.get(playerBId);
    if (!pA || !pB || pA.id === pB.id) return null;
    return deriveHeadToHead(pA, pB, world.games);
  }, [playerMap, playerAId, playerBId, world.games]);

  const pA = playerMap.get(playerAId);
  const pB = playerMap.get(playerBId);

  return (
    <div className="space-y-6">
      <div className="border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold flex items-center gap-2">
          <span>Rivalries &amp; Head-to-Head History</span>
          <GlossaryHint termKey="rivalries" />
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Every rivalry score, streak, and historical timeline is derived strictly from verified game records
        </p>
      </div>

      {/* Custom H2H Selector */}
      <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5 shrink-0">
          <Swords className="w-4 h-4 text-[#C9A24E]" />
          Compare Matchup:
        </span>
        <select
          aria-label="Select Player A for Head-to-Head"
          value={playerAId}
          onChange={(e) => setPlayerAId(e.target.value)}
          className="flex-1 px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
        >
          {world.players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.ratings.classical})
            </option>
          ))}
        </select>
        <span className="text-xs text-neutral-400 text-center">vs</span>
        <select
          aria-label="Select Player B for Head-to-Head"
          value={playerBId}
          onChange={(e) => setPlayerBId(e.target.value)}
          className="flex-1 px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
        >
          {world.players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.ratings.classical})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top Natural Rivalries List */}
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#C9A24E]" />
            Emerged Federation Rivalries ({rivalries.length})
          </h2>
          {rivalries.length === 0 ? (
            <div className="p-6 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] text-xs text-neutral-500">
              No repeat pairings recorded yet. Simulate rounds or tournaments for natural rivalries to form.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
              {rivalries.map((r) => {
                const a = playerMap.get(r.playerAId);
                const b = playerMap.get(r.playerBId);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setPlayerAId(r.playerAId);
                      setPlayerBId(r.playerBId);
                    }}
                    className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      (playerAId === r.playerAId && playerBId === r.playerBId) ||
                      (playerAId === r.playerBId && playerBId === r.playerAId)
                        ? 'border-neutral-900 dark:border-[#C9A24E] bg-white dark:bg-[#15181C]'
                        : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {a?.name} vs {b?.name}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {r.intensityScore}/100
                      </span>
                    </div>
                    <div className="text-xs text-neutral-500 mt-1 font-mono-tabular">
                      Score: {r.winsA}–{r.draws}–{r.winsB} · {r.totalGames} Games · {r.finalMeetings} Finals
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Detailed H2H Dossier */}
        <div className="lg:col-span-7">
          {!activeH2H || !pA || !pB ? (
            <div className="p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] text-center text-sm text-neutral-500">
              These two competitors have not met in an official recorded game yet.
            </div>
          ) : (
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                <div>
                  <div className="text-xs text-neutral-500">
                    Head-to-Head Record · Intensity {activeH2H.intensityScore}/100
                  </div>
                  <h2 className="font-display text-xl font-semibold mt-1">
                    {pA.flag} {pA.name} vs {pB.flag} {pB.name}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => togglePinnedRivalry(activeH2H.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                      pinnedSet.has(activeH2H.id)
                        ? 'border-amber-600 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    {pinnedSet.has(activeH2H.id) ? 'Pinned to Dashboard' : 'Pin to Dashboard'}
                  </button>
                  <div className="text-2xl font-mono-tabular font-semibold">
                    {activeH2H.winsA} – {activeH2H.draws} – {activeH2H.winsB}
                  </div>
                </div>
              </div>

              <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {activeH2H.narrative}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                  <div className="text-neutral-500">{pA.name.split(' ')[0]} White Wins</div>
                  <div className="font-mono-tabular font-semibold text-base mt-0.5">{activeH2H.whiteWinsA}</div>
                </div>
                <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                  <div className="text-neutral-500">{pA.name.split(' ')[0]} Black Wins</div>
                  <div className="font-mono-tabular font-semibold text-base mt-0.5">{activeH2H.blackWinsA}</div>
                </div>
                <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                  <div className="text-neutral-500">Avg Length</div>
                  <div className="font-mono-tabular font-semibold text-base mt-0.5">{activeH2H.avgPly} moves</div>
                </div>
                <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                  <div className="text-neutral-500">Longest Streaks</div>
                  <div className="font-mono-tabular font-semibold text-base mt-0.5">
                    {activeH2H.longestStreakA} / {activeH2H.longestStreakB}
                  </div>
                </div>
              </div>

              {(activeH2H.importantVictoryGameId || activeH2H.closestGameId) && (
                <div className="flex flex-wrap gap-3 text-xs pt-1">
                  {activeH2H.importantVictoryGameId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGameId(activeH2H.importantVictoryGameId!);
                        setActiveSection('archives');
                      }}
                      className="underline text-amber-700 dark:text-amber-400 cursor-pointer"
                    >
                      Inspect Landmark Decisive Game
                    </button>
                  )}
                  {activeH2H.closestGameId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGameId(activeH2H.closestGameId!);
                        setActiveSection('archives');
                      }}
                      className="underline text-neutral-600 dark:text-neutral-300 cursor-pointer"
                    >
                      Inspect Closest Contest
                    </button>
                  )}
                </div>
              )}

              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4 space-y-2.5">
                <h3 className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  Chronological Rivalry Timeline
                </h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {activeH2H.timeline.map((ev) => (
                    <div
                      key={ev.gameId}
                      className="flex items-center justify-between gap-3 text-xs py-2 border-b border-neutral-100 dark:border-neutral-800/70 last:border-0"
                    >
                      <div>
                        <div className="font-medium text-neutral-900 dark:text-neutral-100">
                          S{ev.season} · {ev.tournamentName} (R{ev.roundNumber})
                        </div>
                        <div className="text-neutral-500">{ev.summary}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGameId(ev.gameId);
                          setActiveSection('archives');
                        }}
                        className="underline text-neutral-700 dark:text-[#C9A24E] shrink-0 cursor-pointer"
                      >
                        Replay
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
