import React, { useMemo, useState } from 'react';
import { Archive, FastForward, Play, Plus, Trash2, Trophy } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { STANDARD_TIME_CONTROLS } from '../simulation/universe';
import { TiebreakCriterion, Tournament, TournamentFormat, TournamentScope } from '../types/chess';
import { GlossaryHint } from '../components/GlossaryHint';

import {
  buildTournamentSchedulePreview,
  validateTeamRostersForTournament,
} from '../simulation/tournaments';

const FORMATS: TournamentFormat[] = [
  'Round Robin',
  'Double Round Robin',
  'Swiss',
  'Single Elimination',
  'Double Elimination',
  'Team Championship',
  'Multi-Stage',
  'Custom',
];

const FORMAT_SUMMARIES: Partial<Record<TournamentFormat, string>> = {
  'Round Robin': 'All entrants play each other once with rotating colors.',
  'Double Round Robin': 'Two full legs; every pairing plays once as White and once as Black.',
  Swiss: 'Score-grouped pairings, color balancing, no repeat opponents.',
  'Single Elimination': 'Seeded knockout bracket; one loss eliminates.',
  'Double Elimination': 'Winners & Losers brackets; two losses eliminate, with Grand Final Reset if needed.',
  'Team Championship': 'Multi-board club league (2 match points win, 1 draw, board points tiebreak).',
  'Multi-Stage': 'Swiss qualification rounds followed by top-4 knockout bracket.',
  Custom: 'Flexible Swiss schedule configured to your custom round count.',
};

const SCOPES: TournamentScope[] = [
  'World Championship',
  'Continental Championship',
  'National Championship',
  'Regional Open',
  'Club League',
  'Invitational Elite',
];

const TIEBREAK_PRESETS: Record<string, { label: string; order: TiebreakCriterion[] }> = {
  buchholz: {
    label: 'Buchholz First',
    order: ['Buchholz', 'Sonneborn-Berger', 'Head-to-Head', 'Wins'],
  },
  sb: {
    label: 'Sonneborn-Berger First',
    order: ['Sonneborn-Berger', 'Buchholz', 'Head-to-Head', 'Wins'],
  },
  h2h: {
    label: 'Head-to-Head First',
    order: ['Head-to-Head', 'Buchholz', 'Sonneborn-Berger', 'Wins'],
  },
  wins: {
    label: 'Most Wins First',
    order: ['Wins', 'Buchholz', 'Sonneborn-Berger', 'Head-to-Head'],
  },
};

export const TournamentsView: React.FC = () => {
  const {
    world,
    selectedTournamentId,
    setSelectedTournamentId,
    createTournament,
    simulateRound,
    simulateTournament,
    startLiveRoundMatches,
    startSingleLivePairing,
    withdrawParticipant,
    archiveTournament,
    deleteTournament,
    simulationBusy,
    setSelectedGameId,
    setActiveSection,
  } = useUniverse();

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('Swiss');
  const [scope, setScope] = useState<TournamentScope>('World Championship');
  const [tcKey, setTcKey] = useState<keyof typeof STANDARD_TIME_CONTROLS>('rapid');
  const [rounds, setRounds] = useState(5);
  const [entrantCount, setEntrantCount] = useState(8);
  const [minRating, setMinRating] = useState(0);
  const [maxRating, setMaxRating] = useState(3200);
  const [boardsPerMatch, setBoardsPerMatch] = useState(4);
  const [prizePool, setPrizePool] = useState(100000);
  const [seedingMode, setSeedingMode] = useState<Tournament['rules']['seedingMode']>('Rating');
  const [tiebreakPreset, setTiebreakPreset] = useState<keyof typeof TIEBREAK_PRESETS>('buchholz');
  const [colorBalance, setColorBalance] = useState(true);
  const [multiStageQualifiers, setMultiStageQualifiers] = useState(4);
  const [manualEntrantIds, setManualEntrantIds] = useState<string[] | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | 'In Progress' | 'Completed' | 'Archived'>('All');

  const filteredTournaments = useMemo(
    () =>
      world.tournaments.filter((t) =>
        statusFilter === 'All' ? t.status !== 'Archived' : t.status === statusFilter
      ),
    [world.tournaments, statusFilter]
  );

  const activeTour = useMemo(
    () =>
      world.tournaments.find((t) => t.id === selectedTournamentId) ??
      filteredTournaments[0] ??
      null,
    [world.tournaments, selectedTournamentId, filteredTournaments]
  );

  const [viewRound, setViewRound] = useState<number>(1);
  const displayedRound = useMemo(() => {
    if (!activeTour) return null;
    return (
      activeTour.rounds.find((r) => r.roundNumber === viewRound) ??
      activeTour.rounds[activeTour.currentRound - 1] ??
      activeTour.rounds[activeTour.rounds.length - 1] ??
      null
    );
  }, [activeTour, viewRound]);

  const playerMap = useMemo(() => new Map(world.players.map((p) => [p.id, p])), [world.players]);
  const teamMap = useMemo(() => new Map(world.teams.map((t) => [t.id, t])), [world.teams]);

  const isTeamFormat = format === 'Team Championship';

  const eligiblePool = useMemo(() => {
    if (isTeamFormat) {
      return [...world.teams]
        .sort((a, b) => b.championships - a.championships || b.reputation - a.reputation)
        .map((t) => ({ id: t.id, label: `${t.name} (${t.shortCode})`, rating: t.reputation }));
    }
    return world.players
      .filter(
        (p) =>
          !p.retired &&
          p.ratings.classical >= minRating &&
          p.ratings.classical <= maxRating
      )
      .sort((a, b) => b.ratings.classical - a.ratings.classical)
      .map((p) => ({
        id: p.id,
        label: `${p.flag} ${p.name}`,
        rating: p.ratings.classical,
      }));
  }, [isTeamFormat, world.teams, world.players, minRating, maxRating]);

  const selectedEntrantIds = useMemo(() => {
    const eligibleSet = new Set(eligiblePool.map((e) => e.id));
    if (manualEntrantIds !== null) {
      return manualEntrantIds.filter((id) => eligibleSet.has(id));
    }
    return eligiblePool.slice(0, Math.max(2, entrantCount)).map((e) => e.id);
  }, [manualEntrantIds, eligiblePool, entrantCount]);

  const schedulePreview = useMemo(() => {
    const tc = STANDARD_TIME_CONTROLS[tcKey] ?? STANDARD_TIME_CONTROLS.rapid;
    return buildTournamentSchedulePreview(
      {
        format,
        timeControlCategory: tc.category,
        rounds,
        participantIds: selectedEntrantIds,
        isTeamTournament: isTeamFormat,
        seedingMode,
        colorBalance,
        boardsPerTeamMatch: boardsPerMatch,
        multiStageQualifiersPerGroup: multiStageQualifiers,
      },
      world.players,
      world.teams
    );
  }, [
    tcKey,
    format,
    rounds,
    selectedEntrantIds,
    isTeamFormat,
    seedingMode,
    colorBalance,
    boardsPerMatch,
    multiStageQualifiers,
    world.players,
    world.teams,
  ]);

  const teamRosterCheck = useMemo(() => {
    if (!isTeamFormat) return { ok: true, shortTeams: [] };
    return validateTeamRostersForTournament(selectedEntrantIds, world.teams, world.players, boardsPerMatch);
  }, [isTeamFormat, selectedEntrantIds, world.teams, world.players, boardsPerMatch]);

  const launchBlockedReason =
    selectedEntrantIds.length < 2
      ? 'Disabled because at least 2 eligible entrants must be selected.'
      : rounds < 1
      ? 'Disabled because round count must be at least 1.'
      : null;

  const handleToggleEntrant = (id: string) => {
    const current = selectedEntrantIds;
    if (current.includes(id)) {
      setManualEntrantIds(current.filter((x) => x !== id));
    } else {
      setManualEntrantIds([...current, id]);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (launchBlockedReason) return;

    const created = createTournament({
      name: name.trim() || `Season ${world.season} ${format}`,
      format,
      scope,
      timeControlKey: tcKey,
      rounds,
      minRating,
      maxRating,
      participantIds: selectedEntrantIds,
      isTeamTournament: isTeamFormat,
      boardsPerTeamMatch: boardsPerMatch,
      prizePool,
      seedingMode,
      tiebreakOrder: TIEBREAK_PRESETS[tiebreakPreset]?.order,
      colorBalance,
      multiStageQualifiersPerGroup: multiStageQualifiers,
    });
    setName('');
    setManualEntrantIds(null);
    setShowCreate(false);
    setViewRound(1);
    setSelectedTournamentId(created.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Tournaments & Championships
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Organize Swiss, Round Robin, Knockout, Team Leagues, and Multi-Stage competitions
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {showCreate ? 'Close Builder' : 'Create Tournament'}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6 space-y-4"
        >
          <h2 className="text-base font-semibold">New Competition Setup</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block text-xs space-y-1 sm:col-span-2">
              <span className="font-medium">Competition Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`Season ${world.season} Grand Classic`}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium inline-flex items-center gap-1">
                Format
                <GlossaryHint
                  termKey={
                    format === 'Double Elimination'
                      ? 'double-elimination'
                      : format === 'Team Championship'
                      ? 'team-board-points'
                      : format.includes('Round Robin')
                      ? 'round-robin'
                      : 'swiss'
                  }
                />
              </span>
              <select
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value as TournamentFormat);
                  setManualEntrantIds(null);
                }}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Scope</span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as TournamentScope)}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                {SCOPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Time Control</span>
              <select
                value={tcKey}
                onChange={(e) => setTcKey(e.target.value as keyof typeof STANDARD_TIME_CONTROLS)}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                {Object.entries(STANDARD_TIME_CONTROLS).map(([k, tc]) => (
                  <option key={k} value={k}>
                    {tc.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Quick Top-N Count</span>
              <input
                type="number"
                min={2}
                max={24}
                value={entrantCount}
                onChange={(e) => {
                  setEntrantCount(Number(e.target.value));
                  setManualEntrantIds(null);
                }}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Swiss / Custom Rounds</span>
              <input
                type="number"
                min={1}
                max={15}
                value={rounds}
                onChange={(e) => setRounds(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Prize Pool ($)</span>
              <input
                type="number"
                min={0}
                step={5000}
                value={prizePool}
                onChange={(e) => setPrizePool(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Seeding Mode</span>
              <select
                value={seedingMode}
                onChange={(e) =>
                  setSeedingMode(e.target.value as Tournament['rules']['seedingMode'])
                }
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                <option value="Rating">Rating (High to Low)</option>
                <option value="Season Points">Season Points</option>
                <option value="Random">Random Draw</option>
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium inline-flex items-center gap-1">
                Tiebreak Priority
                <GlossaryHint termKey="tiebreaks" />
              </span>
              <select
                value={tiebreakPreset}
                onChange={(e) => setTiebreakPreset(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                {Object.entries(TIEBREAK_PRESETS).map(([k, p]) => (
                  <option key={k} value={k}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Min Rating Filter</span>
              <input
                type="number"
                min={0}
                max={3000}
                value={minRating}
                onChange={(e) => setMinRating(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium">Max Rating Filter</span>
              <input
                type="number"
                min={500}
                max={3500}
                value={maxRating}
                onChange={(e) => setMaxRating(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            {format === 'Team Championship' && (
              <label className="block text-xs space-y-1">
                <span className="font-medium">Boards Per Match</span>
                <input
                  type="number"
                  min={2}
                  max={6}
                  value={boardsPerMatch}
                  onChange={(e) => setBoardsPerMatch(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
                />
              </label>
            )}
            {format === 'Multi-Stage' && (
              <label className="block text-xs space-y-1">
                <span className="font-medium">Knockout Qualifiers</span>
                <select
                  value={multiStageQualifiers}
                  onChange={(e) => setMultiStageQualifiers(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
                >
                  <option value={2}>Top 2 Final</option>
                  <option value={4}>Top 4 Semifinals</option>
                  <option value={8}>Top 8 Quarterfinals</option>
                </select>
              </label>
            )}
            <label className="flex items-center gap-2 text-xs cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={colorBalance}
                onChange={(e) => setColorBalance(e.target.checked)}
              />
              <span>Color-Balanced Pairings</span>
            </label>
          </div>

          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {FORMAT_SUMMARIES[format] ?? 'Standard tournament rules.'}
          </p>

          {/* Hand-Pick Entrants & Schedule Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold">
                  Entrant Field ({selectedEntrantIds.length} / {eligiblePool.length} eligible)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setManualEntrantIds(eligiblePool.slice(0, Math.max(2, entrantCount)).map((e) => e.id))
                    }
                    className="underline cursor-pointer text-neutral-600 dark:text-neutral-300"
                  >
                    Top {entrantCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualEntrantIds(eligiblePool.map((e) => e.id))}
                    className="underline cursor-pointer text-neutral-600 dark:text-neutral-300"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualEntrantIds([])}
                    className="underline cursor-pointer text-neutral-500"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {eligiblePool.map((ent) => {
                  const checked = selectedEntrantIds.includes(ent.id);
                  return (
                    <label
                      key={ent.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border cursor-pointer ${
                        checked
                          ? 'border-neutral-900 dark:border-[#C9A24E] bg-neutral-50 dark:bg-neutral-900/60'
                          : 'border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleEntrant(ent.id)}
                        />
                        <span className="truncate">{ent.label}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-neutral-500 shrink-0">
                        {ent.rating}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Pre-Launch Field &amp; Round 1 Preview</span>
                <span className="font-mono-tabular text-neutral-500">
                  {schedulePreview.estimatedRounds} Rd(s)
                </span>
              </div>
              <p className="text-[11px] text-neutral-500">{schedulePreview.note}</p>
              {schedulePreview.round1Pairings.length === 0 ? (
                <div className="text-neutral-500 py-3">Select at least 2 entrants to preview Round 1 matchups.</div>
              ) : (
                <div className="max-h-32 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
                  {schedulePreview.round1Pairings.map((pr, i) => {
                    const wName =
                      pr.whiteId === 'BYE'
                        ? 'BYE'
                        : isTeamFormat
                        ? teamMap.get(pr.whiteId)?.shortCode ?? pr.whiteId
                        : playerMap.get(pr.whiteId)?.name ?? pr.whiteId;
                    const bName =
                      pr.blackId === 'BYE'
                        ? 'BYE'
                        : isTeamFormat
                        ? teamMap.get(pr.blackId)?.shortCode ?? pr.blackId
                        : playerMap.get(pr.blackId)?.name ?? pr.blackId;
                    return (
                      <div key={i} className="py-1 flex items-center justify-between gap-2">
                        <span className="text-neutral-400 font-mono-tabular">B{i + 1}</span>
                        <span className="truncate flex-1">
                          {wName} <span className="text-neutral-400">vs</span> {bName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {!teamRosterCheck.ok && (
            <div className="p-3 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200">
              Roster notice: {teamRosterCheck.shortTeams.map((s) => `${s.teamName} (${s.activeCount}/${boardsPerMatch} active)`).join(', ')} have fewer active players than boards per match. Missing boards will automatically count as board forfeits.
            </div>
          )}

          {launchBlockedReason && (
            <div className="text-xs text-amber-700 dark:text-amber-400">
              {launchBlockedReason}
            </div>
          )}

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
              disabled={Boolean(launchBlockedReason)}
              className="px-4 py-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-45 cursor-pointer"
            >
              Launch Competition
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto">
        {(['All', 'In Progress', 'Completed', 'Archived'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === st
                ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                : 'bg-neutral-100 dark:bg-neutral-800/70 text-neutral-700 dark:text-neutral-300'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Competition List */}
        <div className="lg:col-span-4 space-y-2.5">
          {filteredTournaments.length === 0 ? (
            <div className="p-6 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] text-xs text-neutral-500">
              No tournaments match this filter.
            </div>
          ) : (
            filteredTournaments.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedTournamentId(t.id);
                  setViewRound(t.currentRound);
                }}
                className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  activeTour?.id === t.id
                    ? 'border-neutral-900 dark:border-[#C9A24E] bg-white dark:bg-[#15181C]'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] hover:border-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {t.name}
                  </div>
                  <span className="text-[11px] font-mono-tabular text-neutral-500 shrink-0">
                    S{t.season}
                  </span>
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  {t.format} · {t.timeControl.category} · {t.status}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Active Tournament Console */}
        <div className="lg:col-span-8">
          {!activeTour ? (
            <div className="p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] text-center text-sm text-neutral-500">
              Select a tournament to inspect standings, pairings, and simulations.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      Season {activeTour.season} · {activeTour.scope} · {activeTour.format} · {activeTour.timeControl.label}
                    </div>
                    <h2 className="font-display text-2xl font-semibold mt-1">{activeTour.name}</h2>
                    {activeTour.championId && (
                      <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5" />
                        Champion:{' '}
                        {activeTour.rules.isTeamTournament
                          ? teamMap.get(activeTour.championId)?.name
                          : playerMap.get(activeTour.championId)?.name}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    {activeTour.status === 'In Progress' && (
                      <>
                        <button
                          type="button"
                          onClick={() => startLiveRoundMatches(activeTour.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Watch Round
                        </button>
                        <button
                          type="button"
                          disabled={simulationBusy}
                          onClick={() => void simulateRound(activeTour.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          Sim Round {activeTour.currentRound}
                        </button>
                        <button
                          type="button"
                          disabled={simulationBusy}
                          onClick={() => void simulateTournament(activeTour.id)}
                          className="px-3 py-2 rounded border border-amber-600 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-500/10 disabled:opacity-50 cursor-pointer"
                        >
                          Sim Entire Event
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => archiveTournament(activeTour.id)}
                      aria-label={`Archive ${activeTour.name}`}
                      className="p-2 rounded border border-neutral-300 dark:border-neutral-700 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === activeTour.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            deleteTournament(activeTour.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeTour.id)}
                        aria-label={`Delete ${activeTour.name}`}
                        className="p-2 rounded border border-neutral-300 dark:border-neutral-700 text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Standings Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                        <th className="py-2 pr-3 font-medium">#</th>
                        <th className="py-2 pr-3 font-medium">
                          {activeTour.rules.isTeamTournament ? 'Club' : 'Player'}
                        </th>
                        <th className="py-2 px-2 font-medium text-right">GP</th>
                        <th className="py-2 px-2 font-medium text-right">W-D-L</th>
                        <th className="py-2 px-2 font-medium text-right">Pts</th>
                        {activeTour.rules.isTeamTournament && (
                          <th className="py-2 px-2 font-medium text-right">Boards</th>
                        )}
                        <th className="py-2 px-2 font-medium text-right hidden sm:table-cell">SB / Buch</th>
                        <th className="py-2 pl-2 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                      {activeTour.standings.map((row) => {
                        const entityName = activeTour.rules.isTeamTournament
                          ? teamMap.get(row.participantId)?.name ?? row.participantId
                          : playerMap.get(row.participantId)?.name ?? row.participantId;
                        return (
                          <tr key={row.participantId}>
                            <td className="py-2.5 pr-3 font-mono-tabular text-neutral-500">{row.rank}</td>
                            <td className="py-2.5 pr-3 font-medium text-neutral-900 dark:text-neutral-100">
                              {entityName}
                              {row.disqualified && <span className="text-red-600 dark:text-red-400 ml-1">(DQ)</span>}
                              {!row.disqualified && row.withdrawn && (
                                <span className="text-amber-600 dark:text-amber-400 ml-1">(Withdrawn)</span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-tabular">{row.played}</td>
                            <td className="py-2.5 px-2 text-right font-mono-tabular">
                              {row.wins}-{row.draws}-{row.losses}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-tabular font-semibold">
                              {row.points}
                            </td>
                            {activeTour.rules.isTeamTournament && (
                              <td className="py-2.5 px-2 text-right font-mono-tabular">
                                {row.boardPoints ?? 0}
                              </td>
                            )}
                            <td className="py-2.5 px-2 text-right font-mono-tabular text-neutral-500 hidden sm:table-cell">
                              {row.sonnebornBerger} / {row.buchholz}
                            </td>
                            <td className="py-2.5 pl-2 text-right space-x-2 whitespace-nowrap">
                              {!row.withdrawn && !row.disqualified && activeTour.status === 'In Progress' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => withdrawParticipant(activeTour.id, row.participantId, 'withdraw')}
                                    className="text-neutral-500 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
                                  >
                                    Withdraw
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => withdrawParticipant(activeTour.id, row.participantId, 'disqualify')}
                                    className="text-neutral-500 hover:text-red-500 cursor-pointer"
                                  >
                                    DQ
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Round Pairings & Results */}
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                  <h3 className="text-sm font-semibold">
                    {displayedRound?.name ?? 'Pairings'}
                  </h3>
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {activeTour.rounds.map((r) => (
                      <button
                        key={r.roundNumber}
                        type="button"
                        onClick={() => setViewRound(r.roundNumber)}
                        className={`px-2.5 py-1 rounded text-xs font-mono-tabular cursor-pointer ${
                          (displayedRound?.roundNumber ?? activeTour.currentRound) === r.roundNumber
                            ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-semibold'
                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        R{r.roundNumber}
                      </button>
                    ))}
                  </div>
                </div>

                {displayedRound && (
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                    {displayedRound.pairings.map((p) => {
                      const wName =
                        p.whiteId === 'BYE'
                          ? 'BYE'
                          : p.whiteId === 'FORFEIT'
                          ? 'FORFEIT'
                          : playerMap.get(p.whiteId)?.name ?? p.whiteId;
                      const bName =
                        p.blackId === 'BYE'
                          ? 'BYE'
                          : p.blackId === 'FORFEIT'
                          ? 'FORFEIT'
                          : playerMap.get(p.blackId)?.name ?? p.blackId;
                      const wTeam = p.whiteTeamId ? teamMap.get(p.whiteTeamId)?.shortCode : null;
                      const bTeam = p.blackTeamId ? teamMap.get(p.blackTeamId)?.shortCode : null;

                      return (
                        <div
                          key={p.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono-tabular text-neutral-400 w-6">B{p.boardNumber}</span>
                            {p.bracketSide && (
                              <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] font-medium text-neutral-600 dark:text-neutral-300 shrink-0">
                                {p.bracketSide}
                              </span>
                            )}
                            <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                              {wName} {wTeam ? `(${wTeam})` : ''}
                            </span>
                            <span className="text-neutral-400">vs</span>
                            <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                              {bName} {bTeam ? `(${bTeam})` : ''}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            {p.byeWinnerId ? (
                              <span className="font-mono-tabular text-neutral-500">1–0 (Bye)</span>
                            ) : p.status === 'Completed' && p.gameId ? (
                              <>
                                <span className="font-mono-tabular font-semibold">
                                  {p.result === '*' || p.isSystemSafetyCapped
                                    ? '* (Safety Cap — Excluded)'
                                    : p.result}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedGameId(p.gameId!);
                                    setActiveSection('archives');
                                  }}
                                  className="underline text-neutral-700 dark:text-[#C9A24E] cursor-pointer"
                                >
                                  Replay
                                </button>
                              </>
                            ) : p.status === 'Completed' && p.result ? (
                              <span className="font-mono-tabular font-semibold">
                                {p.result} {p.forfeitWinnerId ? '(Forfeit)' : ''}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => startSingleLivePairing(activeTour.id, p.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                <Play className="w-3 h-3" />
                                Watch Live
                              </button>
                            )}
                          </div>
                        </div>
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
