import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowRightLeft, ArrowUp, Crown, Plus, Sparkles, Users } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import {
  computeTeamChemistry,
  computeTransferSigningFee,
  evaluateTeamByCoach,
} from '../simulation/teams';
import { GlossaryHint } from '../components/GlossaryHint';
import { AITeam } from '../types/chess';

const PHILOSOPHIES: AITeam['philosophy'][] = [
  'Positional School',
  'Tactical Firepower',
  'Youth Prospects',
  'Elite Galacticos',
  'Homegrown Talent',
  'Balanced',
];

export const TeamsView: React.FC = () => {
  const {
    world,
    selectedTeamId,
    setSelectedTeamId,
    createTeam,
    transferPlayerToTeam,
    reorderTeamBoard,
    swapTeamReserve,
    setTeamCaptain,
    runCoachOptimization,
    setSelectedPlayerId,
    setActiveSection,
  } = useUniverse();

  const [transferError, setTransferError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [motto, setMotto] = useState('');
  const [coachName, setCoachName] = useState('');
  const [philosophy, setPhilosophy] = useState<AITeam['philosophy']>('Balanced');
  const [primaryColor, setPrimaryColor] = useState('#1E293B');
  const [secondaryColor, setSecondaryColor] = useState('#C9A24E');
  const [transferPlayerId, setTransferPlayerId] = useState('');
  const [transferTargetTeamId, setTransferTargetTeamId] = useState('');

  const activeTeam = useMemo(
    () => world.teams.find((t) => t.id === selectedTeamId) ?? world.teams[0] ?? null,
    [world.teams, selectedTeamId]
  );

  const coachReport = useMemo(
    () => (activeTeam ? evaluateTeamByCoach(activeTeam, world.players) : null),
    [activeTeam, world.players]
  );

  const squadPlayers = useMemo(() => {
    if (!activeTeam) return [];
    const teamPlayers = world.players.filter((p) => p.contract.teamId === activeTeam.id);
    const mainSet = new Set(activeTeam.mainLineupIds);
    const orderedMain = activeTeam.mainLineupIds
      .map((id) => teamPlayers.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const reserves = teamPlayers
      .filter((p) => !mainSet.has(p.id))
      .sort((a, b) => b.ratings.classical - a.ratings.classical);
    return [...orderedMain, ...reserves];
  }, [activeTeam, world.players]);

  const teamChemistry = useMemo(
    () => (activeTeam ? computeTeamChemistry(activeTeam, world.players).avgChemistry : 50),
    [activeTeam, world.players]
  );

  const freeAgents = useMemo(
    () => world.players.filter((p) => !p.contract.teamId && !p.retired),
    [world.players]
  );

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (teamName.trim().length < 2) return;
    const created = createTeam({
      name: teamName,
      shortCode: shortCode || teamName.slice(0, 3),
      motto,
      philosophy,
      coachName,
      primaryColor,
      secondaryColor,
    });
    setSelectedTeamId(created.id);
    setTeamName('');
    setShortCode('');
    setMotto('');
    setCoachName('');
    setShowCreate(false);
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferPlayerId) return;
    const res = transferPlayerToTeam(transferPlayerId, transferTargetTeamId || null);
    if (!res.ok) {
      setTransferError(res.error ?? 'Transfer rejected.');
      return;
    }
    setTransferError('');
    setTransferPlayerId('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            AI Teams & Autonomous Coaches
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Manage club rosters, multi-board lineups, transfers, scouting, and AI coaching directives
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {showCreate ? 'Close' : 'Create AI Team'}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateTeam}
          className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6 space-y-4"
        >
          <h2 className="text-base font-semibold">Register New Chess Club</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block text-xs space-y-1">
              <span className="font-medium">Team Name</span>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Vienna Royal Chess"
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Short Code</span>
              <input
                type="text"
                maxLength={4}
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
                placeholder="VRC"
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">AI Coach Name</span>
              <input
                type="text"
                value={coachName}
                onChange={(e) => setCoachName(e.target.value)}
                placeholder="GM Sofia Lind"
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Club Philosophy</span>
              <select
                value={philosophy}
                onChange={(e) => setPhilosophy(e.target.value as AITeam['philosophy'])}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                {PHILOSOPHIES.map((ph) => (
                  <option key={ph} value={ph}>
                    {ph}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs space-y-1 sm:col-span-2">
              <span className="font-medium">Club Motto</span>
              <input
                type="text"
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                placeholder="Precision in every endgame"
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Primary Color</span>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-full h-9 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent cursor-pointer"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Accent Color</span>
              <input
                type="color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="w-full h-9 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent cursor-pointer"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
            >
              Create Club
            </button>
          </div>
        </form>
      )}

      {/* Commissioner Transfer Desk */}
      <form
        onSubmit={handleTransfer}
        className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-4 flex flex-col md:flex-row items-stretch md:items-end gap-3"
      >
        <div className="flex-1">
          <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1 flex items-center gap-1.5">
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#C9A24E]" />
            Commissioner Transfer & Contract Desk
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              aria-label="Select player to transfer"
              value={transferPlayerId}
              onChange={(e) => setTransferPlayerId(e.target.value)}
              className="px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
            >
              <option value="">Choose Player...</option>
              {world.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.ratings.classical}) —{' '}
                  {world.teams.find((t) => t.id === p.contract.teamId)?.shortCode ?? 'Free Agent'}
                </option>
              ))}
            </select>
            <select
              aria-label="Select destination team"
              value={transferTargetTeamId}
              onChange={(e) => setTransferTargetTeamId(e.target.value)}
              className="px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
            >
              <option value="">Release to Free Agency</option>
              {world.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  Assign to {t.name} ({t.shortCode})
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={!transferPlayerId}
          className="px-4 py-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
        >
          Execute Move
        </button>
      </form>
      {transferError && (
        <div className="text-xs text-red-600 dark:text-red-400 px-1">{transferError}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Team Selector */}
        <div className="lg:col-span-4 space-y-2.5">
          {world.teams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTeamId(t.id)}
              className={`w-full text-left p-4 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                activeTeam?.id === t.id
                  ? 'border-neutral-900 dark:border-[#C9A24E] bg-white dark:bg-[#15181C]'
                  : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] hover:border-neutral-400'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ backgroundColor: t.primaryColor, color: t.secondaryColor }}
                >
                  {t.shortCode}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {t.name}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                    {t.philosophy} · Div {t.division}
                  </div>
                </div>
              </div>
              <span className="font-mono-tabular text-xs font-semibold shrink-0">
                {t.championships} Titles
              </span>
            </button>
          ))}
        </div>

        {/* Team Dossier & AI Coach Evaluation */}
        <div className="lg:col-span-8">
          {!activeTeam || !coachReport ? (
            <div className="p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] text-center text-sm text-neutral-500">
              Select a team to view lineups and AI Coach directives.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center text-sm font-bold"
                      style={{
                        backgroundColor: activeTeam.primaryColor,
                        color: activeTeam.secondaryColor,
                      }}
                    >
                      {activeTeam.shortCode}
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold">{activeTeam.name}</h2>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        “{activeTeam.motto}” · Coach {activeTeam.coach.name} ({activeTeam.coach.specialty})
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => runCoachOptimization(activeTeam.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Auto-Set Optimal Lineup
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-4">
                  <div>
                    <div className="text-xs text-neutral-500">Squad Avg Elo</div>
                    <div className="text-xl font-mono-tabular font-semibold">{coachReport.squadRating}</div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Chemistry</div>
                    <div className="text-xl font-mono-tabular font-semibold">{teamChemistry}/100</div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Reputation</div>
                    <div className="text-xl font-mono-tabular font-semibold">{activeTeam.reputation}/100</div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Club Budget</div>
                    <div className="text-xl font-mono-tabular font-semibold">
                      ${(activeTeam.budget / 1000).toFixed(0)}k
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Championships</div>
                    <div className="text-xl font-mono-tabular font-semibold">{activeTeam.championships}</div>
                  </div>
                </div>
              </div>

              {/* Board Lineup & Reserves */}
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#C9A24E]" />
                    Match Lineup &amp; Board Assignment ({squadPlayers.length} Rostered)
                    <GlossaryHint termKey="short-lineup" />
                  </h3>
                  <span className="text-[11px] text-neutral-500">
                    Contracts renew at season end when loyalty &amp; budget qualify
                  </span>
                </div>
                {squadPlayers.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No players assigned yet. Use the Commissioner Transfer Desk above to sign free agents.
                  </p>
                ) : (
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {squadPlayers.map((p) => {
                      const boardIdx = activeTeam.mainLineupIds.indexOf(p.id);
                      const isCaptain = activeTeam.captainId === p.id;
                      const isMain = boardIdx >= 0;
                      return (
                        <div
                          key={p.id}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPlayerId(p.id);
                                  setActiveSection('players');
                                }}
                                className="text-left hover:underline font-medium cursor-pointer"
                              >
                                {p.flag} {p.name}
                              </button>
                              {isCaptain && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                                  <Crown className="w-2.5 h-2.5" />
                                  Captain
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-neutral-500 mt-0.5 font-mono-tabular">
                              {isMain ? `Board ${boardIdx + 1}` : 'Reserve'} · Elo {p.ratings.classical} · {p.contract.seasonsRemaining}y contract · Loyalty {p.contract.loyalty} · ${(p.contract.salary / 1000).toFixed(0)}k/yr
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
                            {isMain && (
                              <>
                                <button
                                  type="button"
                                  disabled={boardIdx === 0}
                                  aria-label={`Move ${p.name} up`}
                                  onClick={() => reorderTeamBoard(activeTeam.id, p.id, 'up')}
                                  className="p-1.5 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-35 cursor-pointer"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={boardIdx === activeTeam.mainLineupIds.length - 1}
                                  aria-label={`Move ${p.name} down`}
                                  onClick={() => reorderTeamBoard(activeTeam.id, p.id, 'down')}
                                  className="p-1.5 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-35 cursor-pointer"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const res = swapTeamReserve(activeTeam.id, p.id, !isMain);
                                if (!res.ok && res.error) setTransferError(res.error);
                                else setTransferError('');
                              }}
                              className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            >
                              {isMain ? 'To Reserve' : 'To Main'}
                            </button>
                            {!isCaptain && (
                              <button
                                type="button"
                                onClick={() => setTeamCaptain(activeTeam.id, p.id)}
                                className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                Captain
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                transferPlayerToTeam(p.id, null);
                                setTransferError('');
                              }}
                              className="text-red-600 dark:text-red-400 hover:underline px-1 cursor-pointer"
                            >
                              Release
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* AI Coach Scouting & Strategy Report */}
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
                <h3 className="text-sm font-semibold">AI Coach Assessment &amp; Transfer Strategy</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="font-medium text-emerald-700 dark:text-emerald-400 mb-1">Squad Strengths</div>
                    <ul className="space-y-1 text-neutral-600 dark:text-neutral-300">
                      {coachReport.strengths.map((s) => (
                        <li key={s}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-medium text-amber-700 dark:text-amber-400 mb-1">Focus Weaknesses</div>
                    <ul className="space-y-1 text-neutral-600 dark:text-neutral-300">
                      {coachReport.weaknesses.map((w) => (
                        <li key={w}>• {w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="text-xs pt-2 border-t border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                  <span className="font-semibold">Recruitment Brief: </span>
                  {coachReport.transferAdvice}
                </div>
                {freeAgents.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {freeAgents.slice(0, 4).map((fa) => {
                      const fee = computeTransferSigningFee(fa);
                      return (
                        <button
                          key={fa.id}
                          type="button"
                          onClick={() => {
                            const res = transferPlayerToTeam(fa.id, activeTeam.id);
                            if (!res.ok) setTransferError(res.error ?? 'Insufficient budget.');
                            else setTransferError('');
                          }}
                          className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          Sign {fa.name} ({fa.ratings.classical} · ${(fee / 1000).toFixed(0)}k)
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
