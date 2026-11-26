import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Calendar,
  CheckCircle2,
  Eye,
  FastForward,
  Flame,
  Pin,
  Play,
  Trophy,
  Users,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { deriveAllRivalries, deriveCareerStats } from '../simulation/universe';
import { COMMISSIONER_OBJECTIVES } from '../simulation/objectives';

export const DashboardView: React.FC = () => {
  const {
    world,
    setActiveSection,
    setSelectedTournamentId,
    setSelectedPlayerId,
    setSelectedTeamId,
    setSelectedGameId,
    simulateRound,
    startLiveRoundMatches,
    advanceSeason,
    simulationBusy,
    autoEvolve,
    setAutoEvolve,
    updateSettings,
    togglePinnedRivalry,
    completeObjective,
    dismissObjectives,
    settings,
  } = useUniverse();

  const [rhythmStage, setRhythmStage] = useState<1 | 2 | 3 | 4>(() =>
    world.activeLiveMatches.some((m) => m.status === 'Active')
      ? 2
      : world.games.length > 0
      ? 3
      : 1
  );

  const topPlayers = useMemo(
    () =>
      [...world.players]
        .filter((p) => !p.retired)
        .sort((a, b) => b.ratings.classical - a.ratings.classical)
        .slice(0, 6),
    [world.players]
  );

  const topTeams = useMemo(
    () =>
      [...world.teams]
        .sort((a, b) => b.championships - a.championships || b.reputation - a.reputation)
        .slice(0, 4),
    [world.teams]
  );

  const activeTournaments = useMemo(
    () => world.tournaments.filter((t) => t.status === 'In Progress'),
    [world.tournaments]
  );

  const completedTournaments = useMemo(
    () => world.tournaments.filter((t) => t.status === 'Completed').slice(0, 4),
    [world.tournaments]
  );

  const recentGames = useMemo(() => [...world.games].slice(-6).reverse(), [world.games]);

  const allRivalries = useMemo(
    () => deriveAllRivalries(world.players, world.games),
    [world.players, world.games]
  );

  const rivalries = useMemo(() => allRivalries.slice(0, 4), [allRivalries]);

  const pinnedRivalries = useMemo(() => {
    const pinnedSet = new Set(settings.pinnedRivalryIds ?? []);
    return allRivalries.filter((r) => pinnedSet.has(r.id));
  }, [allRivalries, settings.pinnedRivalryIds]);

  const upcomingMatches = useMemo(() => {
    const items: Array<{
      id: string;
      tournamentId: string;
      tournamentName: string;
      roundNumber: number;
      whiteName: string;
      blackName: string;
    }> = [];
    for (const t of activeTournaments) {
      const round = t.rounds[t.currentRound - 1];
      if (!round) continue;
      for (const p of round.pairings) {
        if (p.status !== 'Pending' || p.whiteId === 'BYE' || p.blackId === 'BYE') continue;
        const w = world.players.find((pl) => pl.id === p.whiteId);
        const b = world.players.find((pl) => pl.id === p.blackId);
        if (w && b) {
          items.push({
            id: p.id,
            tournamentId: t.id,
            tournamentName: t.name,
            roundNumber: round.roundNumber,
            whiteName: w.name,
            blackName: b.name,
          });
        }
        if (items.length >= 6) return items;
      }
    }
    return items;
  }, [activeTournaments, world.players]);

  const latestMovers = useMemo(() => {
    return world.players
      .filter((p) => p.ratings.history.length > 0)
      .map((p) => {
        const last = p.ratings.history[p.ratings.history.length - 1];
        return { player: p, delta: last.delta, rating: last.rating };
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 5);
  }, [world.players]);

  const milestones = useMemo(() => {
    const list: Array<{ playerId: string; name: string; detail: string }> = [];
    for (const p of topPlayers) {
      const st = deriveCareerStats(p.id, world.games, world.tournaments);
      if (st.longestWinStreak >= 3) {
        list.push({
          playerId: p.id,
          name: p.name,
          detail: `${st.longestWinStreak}-game career win streak`,
        });
      } else if (p.titles.length > 0) {
        list.push({
          playerId: p.id,
          name: p.name,
          detail: `${p.titles.length} championship title${p.titles.length > 1 ? 's' : ''}`,
        });
      }
    }
    return list.slice(0, 4);
  }, [topPlayers, world.games, world.tournaments]);

  const playerMap = useMemo(
    () => new Map(world.players.map((p) => [p.id, p])),
    [world.players]
  );

  const primaryTournament = activeTournaments[0];

  return (
    <div className="space-y-8">
      {/* Header & Commissioner Command Strip */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Season {world.season} · {world.players.length} Competitors · {world.games.length} Games Recorded
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 mt-1 text-balance">
            {world.name} — Commissioner Desk
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {primaryTournament ? (
            <>
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => startLiveRoundMatches(primaryTournament.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Watch Live Round
              </button>
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => void simulateRound(primaryTournament.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                Simulate Current Round
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={simulationBusy}
              onClick={() => void advanceSeason()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              Start Season {world.season + 1}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !autoEvolve;
              setAutoEvolve(next);
              updateSettings({ spectatorOnlyMode: next });
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoEvolve || settings.spectatorOnlyMode
                ? 'border-amber-600 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {autoEvolve ? 'Spectator Auto-Evolve: On' : 'Spectator Auto-Evolve'}
          </button>
        </div>
      </section>

      {/* Dominant Next Action Banner */}
      <section className="rounded-lg border border-neutral-300 dark:border-[#C9A24E]/40 bg-white dark:bg-[#15181C] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A24E]">
            Recommended Next Action
          </div>
          {world.activeLiveMatches.some((m) => m.status === 'Active') ? (
            <>
              <h2 className="font-display text-lg font-semibold">
                Live AI Broadcast in Progress ({world.activeLiveMatches.filter((m) => m.status === 'Active').length} Active Board(s))
              </h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-300">
                Local engines are playing real-time moves. Open the Broadcast Room to inspect evaluations, clocks, and PGN commentary.
              </p>
            </>
          ) : primaryTournament ? (
            <>
              <h2 className="font-display text-lg font-semibold">
                {primaryTournament.name} — Round {primaryTournament.currentRound} of {primaryTournament.rules.rounds} Ready
              </h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-300">
                Why now: All Round {primaryTournament.currentRound} pairings are scheduled. Watch live board-by-board engine play or simulate the full round in batch.
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display text-lg font-semibold">
                Season {world.season} Complete — Advance Federation Calendar
              </h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-300">
                Why now: All scheduled Season {world.season} tournaments have finished. Advancing grants seasonal awards, resolves contracts, and seeds Season {world.season + 1}.
              </p>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {world.activeLiveMatches.some((m) => m.status === 'Active') ? (
            <button
              type="button"
              onClick={() => setActiveSection('live')}
              className="px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] text-xs font-semibold cursor-pointer"
            >
              Open Live Broadcast
            </button>
          ) : primaryTournament ? (
            <>
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => startLiveRoundMatches(primaryTournament.id)}
                className="px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Watch Live Round
              </button>
              <button
                type="button"
                disabled={simulationBusy}
                onClick={() => void simulateRound(primaryTournament.id)}
                className="px-4 py-2.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Simulate Round
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={simulationBusy}
              onClick={() => void advanceSeason()}
              className="px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Start Season {world.season + 1}
            </button>
          )}
        </div>
      </section>

      {/* 4-Stage Season Rhythm Strip */}
      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-4 space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {[
            { id: 1 as const, label: '1. Pre-Round Spotlight' },
            { id: 2 as const, label: '2. Live / Batch Play' },
            { id: 3 as const, label: '3. Round Recap' },
            { id: 4 as const, label: '4. Season Awards' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setRhythmStage(st.id)}
              className={`px-3 py-2 rounded-md border text-left text-xs font-semibold transition-colors cursor-pointer ${
                rhythmStage === st.id
                  ? 'border-neutral-900 dark:border-[#C9A24E] bg-neutral-900 dark:bg-[#C9A24E] text-white dark:text-[#111315]'
                  : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
        <div className="text-xs text-neutral-600 dark:text-neutral-300 px-1">
          {rhythmStage === 1 &&
            (upcomingMatches[0]
              ? `Spotlight Pairing: ${upcomingMatches[0].whiteName} vs ${upcomingMatches[0].blackName} in ${upcomingMatches[0].tournamentName} (Round ${upcomingMatches[0].roundNumber}).`
              : 'All current pairings resolved. Open Tournaments to launch a custom championship.')}
          {rhythmStage === 2 &&
            `Currently ${world.activeLiveMatches.filter((m) => m.status === 'Active').length} active live board(s) and ${activeTournaments.length} In Progress tournament(s).`}
          {rhythmStage === 3 &&
            (recentGames[0]
              ? `Latest Result: ${playerMap.get(recentGames[0].whiteId)?.name ?? 'White'} vs ${playerMap.get(recentGames[0].blackId)?.name ?? 'Black'} ended ${recentGames[0].result} (${recentGames[0].termination}, ${recentGames[0].openingName}).`
              : 'Simulate a round or live match to inspect game recaps and rating deltas.')}
          {rhythmStage === 4 &&
            (world.awards.length > 0
              ? `Latest Season Award: ${world.awards[0].title} (${world.awards[0].statSummary}).`
              : `Season ${world.season} awards (MVP, Best Young Prospect, Best Attacker, Club of the Season) are granted upon advancing seasons.`)}
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Active Tournaments</div>
          <div className="text-2xl font-mono-tabular font-semibold mt-1 text-neutral-900 dark:text-neutral-100">
            {activeTournaments.length}
          </div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            {completedTournaments.length} completed
          </div>
        </div>
        <div className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Live Boards</div>
          <div className="text-2xl font-mono-tabular font-semibold mt-1 text-neutral-900 dark:text-neutral-100">
            {world.activeLiveMatches.filter((m) => m.status === 'Active').length}
          </div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Engine-driven autonomous play
          </div>
        </div>
        <div className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">World #1 Rating</div>
          <div className="text-2xl font-mono-tabular font-semibold mt-1 text-neutral-900 dark:text-neutral-100">
            {topPlayers[0]?.ratings.classical ?? 1500}
          </div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 truncate">
            {topPlayers[0]?.name ?? 'No players'}
          </div>
        </div>
        <div className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C]">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">Active Rivalries</div>
          <div className="text-2xl font-mono-tabular font-semibold mt-1 text-neutral-900 dark:text-neutral-100">
            {rivalries.length}
          </div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Derived from {world.games.length} games
          </div>
        </div>
      </section>

      {/* Main Two-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Active Tournaments, Live & Upcoming Matches, Recent Results */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-4">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#C9A24E]" />
                Current Tournaments
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('tournaments')}
                className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
              >
                Manage All
              </button>
            </div>

            {activeTournaments.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  All scheduled Season {world.season} tournaments have concluded.
                </p>
                <button
                  type="button"
                  onClick={() => void advanceSeason()}
                  className="px-4 py-2 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
                >
                  Advance to Season {world.season + 1}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {activeTournaments.map((t) => (
                  <div key={t.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTournamentId(t.id);
                          setActiveSection('tournaments');
                        }}
                        className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 hover:underline text-left cursor-pointer"
                      >
                        {t.name}
                      </button>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {t.format} · {t.timeControl.label} · Round {t.currentRound} of {t.rules.rounds}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startLiveRoundMatches(t.id)}
                        className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        Watch
                      </button>
                      <button
                        type="button"
                        disabled={simulationBusy}
                        onClick={() => void simulateRound(t.id)}
                        className="px-3 py-1.5 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        Sim Round
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Games & Upcoming Pairings */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-4">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#C9A24E]" />
                Live & Upcoming Matches
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('live')}
                className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
              >
                Open Broadcast
              </button>
            </div>

            {world.activeLiveMatches.filter((m) => m.status === 'Active').length > 0 && (
              <div className="mb-4 space-y-2">
                {world.activeLiveMatches
                  .filter((m) => m.status === 'Active')
                  .map((m) => {
                    const w = playerMap.get(m.whiteId);
                    const b = playerMap.get(m.blackId);
                    return (
                      <button
                        key={m.pairingId}
                        type="button"
                        onClick={() => setActiveSection('live')}
                        className="w-full text-left p-3 rounded-md border border-amber-500/40 bg-amber-500/5 hover:bg-amber-500/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                            {w?.name ?? 'White'} vs {b?.name ?? 'Black'}
                          </div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            LIVE · {m.tournamentName} · Move {Math.ceil(m.moves.length / 2)} · {m.openingName}
                          </div>
                        </div>
                        <span className="text-xs font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                          {m.evalCp > 0 ? `+${(m.evalCp / 100).toFixed(1)}` : (m.evalCp / 100).toFixed(1)}
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}

            {upcomingMatches.length === 0 ? (
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                No pending pairings scheduled. Create or advance a tournament to generate matchups.
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {upcomingMatches.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {m.whiteName} vs {m.blackName}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {m.tournamentName} · Round {m.roundNumber}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTournamentId(m.tournamentId);
                        setActiveSection('tournaments');
                      }}
                      className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline shrink-0 cursor-pointer"
                    >
                      Inspect
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Results */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-4">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Recent Completed Games
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('archives')}
                className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
              >
                Full Archive
              </button>
            </div>

            {recentGames.length === 0 ? (
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                No completed games yet. Run a round or start a live broadcast to populate real engine records.
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {recentGames.map((g) => {
                  const w = playerMap.get(g.whiteId);
                  const b = playerMap.get(g.blackId);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setSelectedGameId(g.id);
                        setActiveSection('archives');
                      }}
                      className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 px-2 -mx-2 rounded transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                          {w?.name ?? 'White'} vs {b?.name ?? 'Black'}
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                          {g.tournamentName} · {g.openingName} · {g.termination}
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-neutral-900 dark:text-neutral-100 shrink-0">
                        {g.result}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Top Players, Top Teams, Rivalries, Champions, Movers & Milestones */}
        <div className="lg:col-span-5 space-y-6">
          {/* Top-Ranked Players */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-3">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Top Classical Rankings
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('rankings')}
                className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
              >
                Leaderboard
              </button>
            </div>
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {topPlayers.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlayerId(p.id);
                    setActiveSection('players');
                  }}
                  className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 px-2 -mx-2 rounded cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-xs font-mono-tabular text-neutral-500">{idx + 1}.</span>
                    <span aria-hidden="true">{p.flag}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {p.name}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                        {p.style} · {p.strengthLevel}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-semibold text-neutral-900 dark:text-neutral-100 shrink-0">
                    {p.ratings.classical}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Top Teams */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-3">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#C9A24E]" />
                Leading Clubs
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('teams')}
                className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
              >
                All Teams
              </button>
            </div>
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {topTeams.map((tm) => (
                <button
                  key={tm.id}
                  type="button"
                  onClick={() => {
                    setSelectedTeamId(tm.id);
                    setActiveSection('teams');
                  }}
                  className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 px-2 -mx-2 rounded cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-neutral-300 dark:border-neutral-700"
                      style={{ backgroundColor: tm.primaryColor }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {tm.name}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        Coach: {tm.coach.name} · {tm.philosophy}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-neutral-700 dark:text-neutral-300 shrink-0">
                    {tm.championships} Titles
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Trending Rivalries */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-3">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#C9A24E]" />
                Trending Rivalries
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('rivalries')}
                className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
              >
                Explore
              </button>
            </div>
            {rivalries.length === 0 ? (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Rivalries emerge organically once two AIs meet two or more times in official play.
              </p>
            ) : (
              <div className="space-y-3">
                {rivalries.map((r) => {
                  const pA = playerMap.get(r.playerAId);
                  const pB = playerMap.get(r.playerBId);
                  return (
                    <div key={r.id} className="text-xs border-b border-neutral-100 dark:border-neutral-800/80 pb-2.5 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between font-medium text-neutral-900 dark:text-neutral-100">
                        <span>{pA?.name} vs {pB?.name}</span>
                        <span className="font-mono-tabular text-amber-600 dark:text-amber-400">
                          {r.winsA}–{r.draws}–{r.winsB}
                        </span>
                      </div>
                      <div className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                        Intensity {r.intensityScore}/100 · {r.totalGames} meetings
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Latest Rating Movements & Champions/Milestones */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <Award className="w-4 h-4 text-[#C9A24E]" />
              Champions, Movers & Milestones
            </h2>

            {completedTournaments.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Recent Champions</div>
                {completedTournaments.map((t) => {
                  const champName = t.rules.isTeamTournament
                    ? world.teams.find((tm) => tm.id === t.championId)?.name
                    : playerMap.get(t.championId ?? '')?.name;
                  return (
                    <div key={t.id} className="text-xs flex justify-between text-neutral-800 dark:text-neutral-200">
                      <span>{t.name}</span>
                      <span className="font-semibold">{champName ?? '—'}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {latestMovers.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Latest Rating Movements</div>
                {latestMovers.map((m) => (
                  <div key={m.player.id} className="text-xs flex justify-between text-neutral-800 dark:text-neutral-200">
                    <span>{m.player.name}</span>
                    <span className={`font-mono-tabular font-semibold ${m.delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {m.rating} ({m.delta >= 0 ? `+${m.delta}` : m.delta})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {milestones.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Career Milestones</div>
                {milestones.map((ms) => (
                  <div key={ms.playerId} className="text-xs text-neutral-700 dark:text-neutral-300">
                    <span className="font-medium">{ms.name}:</span> {ms.detail}
                  </div>
                ))}
              </div>
            )}

            {completedTournaments.length === 0 && latestMovers.length === 0 && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Simulate a round or watch live matches to record official champions and rating movements.
              </p>
            )}
          </div>

          {/* Pinned Rivalries */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Pin className="w-4 h-4 text-[#C9A24E]" />
                Pinned Rivalries
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('rivalries')}
                className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
              >
                Pin Matchups
              </button>
            </div>
            {pinnedRivalries.length === 0 ? (
              <p className="text-xs text-neutral-500">
                No pinned rivalries yet. Pin any emerging Head-to-Head pairing from the Rivalries tab to watch its storyline here.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {pinnedRivalries.map((r) => {
                  const pA = playerMap.get(r.playerAId);
                  const pB = playerMap.get(r.playerBId);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-2 last:border-0 last:pb-0"
                    >
                      <div>
                        <div className="font-semibold">
                          {pA?.name} vs {pB?.name}
                        </div>
                        <div className="text-neutral-500 font-mono-tabular">
                          Score {r.winsA}–{r.draws}–{r.winsB} · Intensity {r.intensityScore}/100
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePinnedRivalry(r.id)}
                        className="text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 underline cursor-pointer"
                      >
                        Unpin
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional Zero-Penalty Commissioner Objectives */}
          {world.dismissedObjectives ? (
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] px-4 py-3 flex items-center justify-between text-xs">
              <span className="text-neutral-500">Commissioner Objectives hidden (optional, zero penalties).</span>
              <button
                type="button"
                onClick={() => dismissObjectives(false)}
                className="underline font-medium cursor-pointer"
              >
                Show Objectives
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
                <div>
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#C9A24E]" />
                    Commissioner Objectives
                  </h2>
                  <p className="text-[11px] text-neutral-500">
                    Optional inspiration goals—skippable anytime with zero penalties.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissObjectives(true)}
                  className="text-xs text-neutral-500 hover:underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
              <div className="space-y-2.5 text-xs">
                {COMMISSIONER_OBJECTIVES.map((obj) => {
                  const done = (world.completedObjectives ?? []).includes(obj.id);
                  return (
                    <div
                      key={obj.id}
                      className="flex items-start justify-between gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-2 last:border-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <div className={`font-semibold ${done ? 'line-through text-neutral-400' : ''}`}>
                          {obj.title}
                        </div>
                        <div className="text-neutral-500">{obj.description}</div>
                      </div>
                      {done ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                          Done
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => completeObjective(obj.id)}
                          className="text-neutral-500 hover:underline shrink-0 cursor-pointer"
                        >
                          Mark Done
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
