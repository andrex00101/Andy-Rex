import React, { useMemo } from 'react';
import { Award, Crown, Medal, Trophy } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { computeWorldRecords, deriveCareerStats } from '../simulation/universe';
import { GlossaryHint } from '../components/GlossaryHint';

export const CareersAndRecordsView: React.FC = () => {
  const { world, setSelectedPlayerId, setSelectedGameId, setActiveSection } = useUniverse();

  const records = useMemo(
    () => computeWorldRecords(world.players, world.games, world.tournaments),
    [world.players, world.games, world.tournaments]
  );

  const hallOfFamePlayers = useMemo(
    () =>
      world.players.filter(
        (p) => world.hallOfFameIds.includes(p.id) || p.hallOfFameInducted
      ),
    [world.players, world.hallOfFameIds]
  );

  const playerMap = useMemo(() => new Map(world.players.map((p) => [p.id, p])), [world.players]);
  const teamMap = useMemo(() => new Map(world.teams.map((t) => [t.id, t])), [world.teams]);

  const careerLeaders = useMemo(
    () =>
      world.players
        .map((p) => ({
          player: p,
          stats: deriveCareerStats(p.id, world.games, world.tournaments),
        }))
        .sort((a, b) => b.stats.championships - a.stats.championships || b.stats.wins - a.stats.wins)
        .slice(0, 12),
    [world.players, world.games, world.tournaments]
  );

  return (
    <div className="space-y-8">
      <div className="border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold">
          Career Histories, Hall of Fame & Records Museum
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          All-time federation records, seasonal awards, Hall of Fame inductees, and verified career totals
        </p>
      </div>

      {/* World Records Museum */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#C9A24E]" />
          Records Museum
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((rec) => (
            <div
              key={rec.category}
              className="p-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] space-y-1.5"
            >
              <div className="text-xs text-neutral-500">{rec.category}</div>
              <div className="text-xl font-mono-tabular font-semibold text-neutral-900 dark:text-neutral-100">
                {rec.value}
              </div>
              <div className="text-sm font-medium">{rec.holderName}</div>
              <div className="text-xs text-neutral-500">{rec.detail}</div>
              {rec.gameId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGameId(rec.gameId!);
                    setActiveSection('archives');
                  }}
                  className="text-xs underline text-amber-600 dark:text-amber-400 cursor-pointer pt-1"
                >
                  Inspect Record Game
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hall of Fame */}
        <div className="lg:col-span-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <Crown className="w-4 h-4 text-[#C9A24E]" />
            <span>Chess Hall of Fame</span>
            <GlossaryHint termKey="hof" />
          </h2>
          {hallOfFamePlayers.length === 0 ? (
            <p className="text-xs text-neutral-500 leading-relaxed">
              No inductees yet. Champions with peak ratings above 2680 or inducted manually by the Commissioner appear here.
            </p>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {hallOfFamePlayers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlayerId(p.id);
                    setActiveSection('players');
                  }}
                  className="w-full text-left py-3 flex items-center justify-between gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 px-2 -mx-2 rounded cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-semibold">{p.flag} {p.name}</div>
                    <div className="text-xs text-neutral-500">
                      Peak {p.ratings.peakClassical} · {p.titles.length} Titles
                    </div>
                  </div>
                  <Medal className="w-4 h-4 text-[#C9A24E] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Season Awards */}
        <div className="lg:col-span-7 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <Award className="w-4 h-4 text-[#C9A24E]" />
            Season Honors & Awards
          </h2>
          {world.awards.length === 0 ? (
            <p className="text-xs text-neutral-500 leading-relaxed">
              Season awards (Player of the Season, Best Young Prospect, Best Attacker, Club of the Season) are awarded automatically when advancing seasons.
            </p>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
              {world.awards.map((aw) => {
                const winnerName =
                  aw.winnerType === 'Team'
                    ? teamMap.get(aw.winnerId)?.name ?? aw.winnerId
                    : playerMap.get(aw.winnerId)?.name ?? aw.winnerId;
                return (
                  <div key={aw.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                        Season {aw.season} · {aw.title}
                      </div>
                      <div className="text-neutral-500">{aw.statSummary}</div>
                    </div>
                    <span className="font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                      {winnerName}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Career Ledger Table */}
      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
        <h2 className="text-base font-semibold">Career Statistics Ledger</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <th className="py-2.5 pr-3 font-medium">Player</th>
                <th className="py-2.5 px-2 font-medium text-right">Games</th>
                <th className="py-2.5 px-2 font-medium text-right">W-D-L</th>
                <th className="py-2.5 px-2 font-medium text-right">
                  <span className="inline-flex items-center gap-1 justify-end">
                    <span>Score %</span>
                    <GlossaryHint termKey="score-pct" align="right" />
                  </span>
                </th>
                <th className="py-2.5 px-2 font-medium text-right">Titles</th>
                <th className="py-2.5 px-2 font-medium text-right">Unbeaten</th>
                <th className="py-2.5 pl-2 font-medium text-right">Peak Elo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {careerLeaders.map(({ player, stats }) => (
                <tr
                  key={player.id}
                  onClick={() => {
                    setSelectedPlayerId(player.id);
                    setActiveSection('players');
                  }}
                  className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 cursor-pointer"
                >
                  <td className="py-2.5 pr-3 font-medium">
                    {player.flag} {player.name}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-tabular">{stats.games}</td>
                  <td className="py-2.5 px-2 text-right font-mono-tabular">
                    {stats.wins}-{stats.draws}-{stats.losses}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-tabular">{stats.winRate}%</td>
                  <td className="py-2.5 px-2 text-right font-mono-tabular">{stats.championships}</td>
                  <td className="py-2.5 px-2 text-right font-mono-tabular">{stats.longestUnbeatenStreak}</td>
                  <td className="py-2.5 pl-2 text-right font-mono-tabular font-semibold">
                    {player.ratings.peakClassical}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
