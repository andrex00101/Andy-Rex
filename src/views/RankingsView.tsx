import React, { useMemo, useState } from 'react';
import { useUniverse } from '../context/UniverseContext';
import { deriveCareerStats } from '../simulation/universe';
import { GlossaryHint } from '../components/GlossaryHint';

type RankingTab =
  | 'classical'
  | 'rapid'
  | 'blitz'
  | 'teams'
  | 'rising'
  | 'alltime'
  | 'season'
  | 'national'
  | 'age-u21'
  | 'age-veteran'
  | 'performance';

export const RankingsView: React.FC = () => {
  const { world, setSelectedPlayerId, setSelectedTeamId, setActiveSection } = useUniverse();
  const [tab, setTab] = useState<RankingTab>('classical');
  const [nationFilter, setNationFilter] = useState<string>('ALL');

  const nations = useMemo(
    () => ['ALL', ...Array.from(new Set(world.players.map((p) => p.nationality))).sort()],
    [world.players]
  );

  const playerStatsMap = useMemo(() => {
    const m = new Map<string, ReturnType<typeof deriveCareerStats>>();
    for (const p of world.players) {
      m.set(p.id, deriveCareerStats(p.id, world.games, world.tournaments));
    }
    return m;
  }, [world.players, world.games, world.tournaments]);

  const seasonPoints = useMemo(() => {
    const pts = new Map<string, number>();
    for (const g of world.games) {
      if (g.season !== world.season || g.result === '*' || g.excludedFromOfficialStats) continue;
      if (g.result === '1-0') pts.set(g.whiteId, (pts.get(g.whiteId) ?? 0) + 1);
      else if (g.result === '0-1') pts.set(g.blackId, (pts.get(g.blackId) ?? 0) + 1);
      else if (g.result === '1/2-1/2') {
        pts.set(g.whiteId, (pts.get(g.whiteId) ?? 0) + 0.5);
        pts.set(g.blackId, (pts.get(g.blackId) ?? 0) + 0.5);
      }
    }
    return pts;
  }, [world.games, world.season]);

  const rankedPlayers = useMemo(() => {
    let list = world.players.filter((p) => (tab === 'alltime' ? true : !p.retired));
    if (tab === 'national' && nationFilter !== 'ALL') {
      list = list.filter((p) => p.nationality === nationFilter);
    } else if (tab === 'rising') {
      list = list.filter((p) => p.age <= 22);
    } else if (tab === 'age-u21') {
      list = list.filter((p) => p.age <= 21);
    } else if (tab === 'age-veteran') {
      list = list.filter((p) => p.age >= 35);
    }

    return [...list].sort((a, b) => {
      if (tab === 'rapid') return b.ratings.rapid - a.ratings.rapid;
      if (tab === 'blitz') return b.ratings.blitz - a.ratings.blitz;
      if (tab === 'alltime') return b.ratings.peakClassical - a.ratings.peakClassical;
      if (tab === 'rising') {
        return (
          b.development.potentialRating +
          b.ratings.classical -
          (a.development.potentialRating + a.ratings.classical)
        );
      }
      if (tab === 'season') {
        return (seasonPoints.get(b.id) ?? 0) - (seasonPoints.get(a.id) ?? 0) || b.ratings.classical - a.ratings.classical;
      }
      if (tab === 'performance') {
        const sA = playerStatsMap.get(a.id)?.winRate ?? 0;
        const sB = playerStatsMap.get(b.id)?.winRate ?? 0;
        return sB - sA || b.ratings.classical - a.ratings.classical;
      }
      return b.ratings.classical - a.ratings.classical;
    });
  }, [world.players, tab, nationFilter, seasonPoints, playerStatsMap]);

  const rankedTeams = useMemo(() => {
    return [...world.teams]
      .map((team) => {
        const roster = world.players.filter((p) => p.contract.teamId === team.id && !p.retired);
        const avgRating =
          roster.length > 0
            ? Math.round(roster.reduce((s, p) => s + p.ratings.classical, 0) / roster.length)
            : 1500;
        return { team, avgRating, count: roster.length };
      })
      .sort((a, b) => b.team.championships - a.team.championships || b.avgRating - a.avgRating);
  }, [world.teams, world.players]);

  const tabs: Array<{ id: RankingTab; label: string }> = [
    { id: 'classical', label: 'Classical' },
    { id: 'rapid', label: 'Rapid' },
    { id: 'blitz', label: 'Blitz' },
    { id: 'teams', label: 'Teams' },
    { id: 'season', label: `Season ${world.season}` },
    { id: 'alltime', label: 'All-Time Peak' },
    { id: 'rising', label: 'Rising Stars' },
    { id: 'national', label: 'National' },
    { id: 'age-u21', label: 'U21 Juniors' },
    { id: 'age-veteran', label: 'Veterans 35+' },
    { id: 'performance', label: 'Win Rate' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <span>World Rankings</span>
            <GlossaryHint termKey="elo-glicko" />
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Official federation standings across Classical, Rapid, Blitz, Teams, and Age Divisions
          </p>
        </div>

        {tab === 'national' && (
          <select
            aria-label="Filter by nationality"
            value={nationFilter}
            onChange={(e) => setNationFilter(e.target.value)}
            className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium"
          >
            {nations.map((n) => (
              <option key={n} value={n}>
                {n === 'ALL' ? 'All Nations' : n}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                : 'bg-neutral-100 dark:bg-neutral-800/70 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'teams' ? (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
                <th className="py-3 px-4 font-medium">Rank</th>
                <th className="py-3 px-4 font-medium">Club</th>
                <th className="py-3 px-4 font-medium">Coach</th>
                <th className="py-3 px-4 font-medium text-right">Avg Elo</th>
                <th className="py-3 px-4 font-medium text-right">Squad</th>
                <th className="py-3 px-4 font-medium text-right">Titles</th>
                <th className="py-3 px-4 font-medium text-right">Reputation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-sm">
              {rankedTeams.map((row, idx) => (
                <tr
                  key={row.team.id}
                  onClick={() => {
                    setSelectedTeamId(row.team.id);
                    setActiveSection('teams');
                  }}
                  className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono-tabular text-neutral-500">{idx + 1}</td>
                  <td className="py-3 px-4 font-medium text-neutral-900 dark:text-neutral-100">
                    {row.team.name} · <span className="text-xs text-neutral-500">{row.team.shortCode}</span>
                  </td>
                  <td className="py-3 px-4 text-xs text-neutral-600 dark:text-neutral-300">
                    {row.team.coach.name}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold">{row.avgRating}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular">{row.count}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular">{row.team.championships}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular">{row.team.reputation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
                <th className="py-3 px-4 font-medium">#</th>
                <th className="py-3 px-4 font-medium">Player</th>
                <th className="py-3 px-4 font-medium hidden md:table-cell">Style & Tier</th>
                <th className="py-3 px-4 font-medium text-right">Age</th>
                <th className="py-3 px-4 font-medium text-right">
                  {tab === 'rapid'
                    ? 'Rapid'
                    : tab === 'blitz'
                    ? 'Blitz'
                    : tab === 'alltime'
                    ? 'Peak Elo'
                    : tab === 'season'
                    ? 'Season Pts'
                    : 'Classical'}
                </th>
                <th className="py-3 px-4 font-medium text-right hidden sm:table-cell">Games</th>
                <th className="py-3 px-4 font-medium text-right">
                  <span className="inline-flex items-center gap-1 justify-end">
                    <span>Score %</span>
                    <GlossaryHint termKey="score-pct" align="right" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-sm">
              {rankedPlayers.map((p, idx) => {
                const st = playerStatsMap.get(p.id);
                const mainMetric =
                  tab === 'rapid'
                    ? p.ratings.rapid
                    : tab === 'blitz'
                    ? p.ratings.blitz
                    : tab === 'alltime'
                    ? p.ratings.peakClassical
                    : tab === 'season'
                    ? seasonPoints.get(p.id) ?? 0
                    : p.ratings.classical;
                return (
                  <tr
                    key={p.id}
                    onClick={() => {
                      setSelectedPlayerId(p.id);
                      setActiveSection('players');
                    }}
                    className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono-tabular text-neutral-500">{idx + 1}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span aria-hidden="true">{p.flag}</span>
                        <div>
                          <div className="font-medium text-neutral-900 dark:text-neutral-100">{p.name}</div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            {p.nationality} · {p.development.arcStage}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-600 dark:text-neutral-300 hidden md:table-cell">
                      {p.style} · {p.strengthLevel}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-neutral-600 dark:text-neutral-300">
                      {p.age}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-neutral-900 dark:text-neutral-100">
                      {mainMetric}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-neutral-500 hidden sm:table-cell">
                      {st?.games ?? 0}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-neutral-700 dark:text-neutral-300">
                      {st && st.games > 0 ? `${st.winRate}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
