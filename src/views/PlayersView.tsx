import React, { useMemo, useState } from 'react';
import { Plus, Search, Shield, Sparkles, UserPlus } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { deriveCareerStats, generateDocumentaryStory } from '../simulation/universe';
import { GlossaryHint } from '../components/GlossaryHint';
import { PlayerAttributes, PlayingStyle } from '../types/chess';

const STYLES: PlayingStyle[] = [
  'Aggressive Attacker',
  'Positional Strategist',
  'Tactical Specialist',
  'Defensive Specialist',
  'Counterattack Expert',
  'Endgame Specialist',
  'Opening Theorist',
  'Unpredictable Creative',
  'Solid Universal',
  'High-Risk High-Reward',
  'Rapid & Blitz Specialist',
];

const FLAGS: Array<{ country: string; flag: string }> = [
  { country: 'Norway', flag: '🇳🇴' },
  { country: 'India', flag: '🇮🇳' },
  { country: 'Germany', flag: '🇩🇪' },
  { country: 'Japan', flag: '🇯🇵' },
  { country: 'Poland', flag: '🇵🇱' },
  { country: 'Spain', flag: '🇪🇸' },
  { country: 'France', flag: '🇫🇷' },
  { country: 'United States', flag: '🇺🇸' },
  { country: 'Armenia', flag: '🇦🇲' },
  { country: 'Netherlands', flag: '🇳🇱' },
  { country: 'Brazil', flag: '🇧🇷' },
  { country: 'Nigeria', flag: '🇳🇬' },
];

export const PlayersView: React.FC = () => {
  const {
    world,
    selectedPlayerId,
    setSelectedPlayerId,
    createPlayer,
    trainPlayer,
    retireTogglePlayer,
    inductHallOfFame,
    setSelectedGameId,
    setActiveSection,
  } = useUniverse();

  const [query, setQuery] = useState('');
  const [styleFilter, setStyleFilter] = useState<string>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [natIdx, setNatIdx] = useState(0);
  const [age, setAge] = useState(21);
  const [initialRating, setInitialRating] = useState(2150);
  const [potentialRating, setPotentialRating] = useState(2550);
  const [style, setStyle] = useState<PlayingStyle>('Tactical Specialist');
  const [preferredColor, setPreferredColor] = useState<'White' | 'Black' | 'Balanced'>('Balanced');
  const [chessIdentity, setChessIdentity] = useState('');
  const [teamId, setTeamId] = useState<string>('');
  const [formError, setFormError] = useState('');

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return world.players
      .filter((p) => {
        if (styleFilter !== 'ALL' && p.style !== styleFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q) ||
          p.style.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.ratings.classical - a.ratings.classical);
  }, [world.players, query, styleFilter]);

  const activePlayer = useMemo(
    () => world.players.find((p) => p.id === selectedPlayerId) ?? filteredPlayers[0] ?? null,
    [world.players, selectedPlayerId, filteredPlayers]
  );

  const careerStats = useMemo(
    () => (activePlayer ? deriveCareerStats(activePlayer.id, world.games, world.tournaments) : null),
    [activePlayer, world.games, world.tournaments]
  );

  const documentary = useMemo(
    () =>
      activePlayer
        ? generateDocumentaryStory(activePlayer, world.games, world.tournaments, world.players)
        : [],
    [activePlayer, world.games, world.tournaments, world.players]
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError('Enter a valid player name (at least 2 characters).');
      return;
    }
    setFormError('');
    const nat = FLAGS[natIdx] ?? FLAGS[0];
    const created = createPlayer({
      name: name.trim(),
      nationality: nat.country,
      flag: nat.flag,
      age,
      initialRating,
      potentialRating: Math.max(initialRating, potentialRating),
      style,
      preferredColor,
      chessIdentity:
        chessIdentity.trim() ||
        `${style} competitor entered into the federation circuit by the Commissioner.`,
      teamId: teamId || null,
    });
    setSelectedPlayerId(created.id);
    setName('');
    setChessIdentity('');
    setShowCreateForm(false);
  };

  const attrKeys: Array<{ key: keyof PlayerAttributes; label: string }> = [
    { key: 'tactical', label: 'Tactical Calculation' },
    { key: 'positional', label: 'Positional Judgment' },
    { key: 'endgame', label: 'Endgame Technique' },
    { key: 'openingPrep', label: 'Opening Preparation' },
    { key: 'timeManagement', label: 'Time Management' },
    { key: 'aggression', label: 'Aggression' },
    { key: 'defensiveDiscipline', label: 'Defensive Discipline' },
    { key: 'riskTolerance', label: 'Risk Tolerance' },
    { key: 'consistency', label: 'Consistency' },
    { key: 'resilience', label: 'Resilience' },
  ];

  const playerMap = useMemo(() => new Map(world.players.map((p) => [p.id, p])), [world.players]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            AI Players & Identities
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Create distinct AI personalities, inspect adaptive opponent scouting reports, and track career arcs
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          {showCreateForm ? 'Close Creator' : 'Create AI Player'}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            New AI Competitor Profile
          </h2>
          {formError && <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Julian Vance"
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
                required
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Nationality</span>
              <select
                value={natIdx}
                onChange={(e) => setNatIdx(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                {FLAGS.map((f, i) => (
                  <option key={f.country} value={i}>
                    {f.flag} {f.country}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Age</span>
              <input
                type="number"
                min={12}
                max={75}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Playing Style</span>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as PlayingStyle)}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Initial Elo</span>
              <input
                type="number"
                min={800}
                max={2950}
                value={initialRating}
                onChange={(e) => setInitialRating(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Potential Elo</span>
              <input
                type="number"
                min={900}
                max={3000}
                value={potentialRating}
                onChange={(e) => setPotentialRating(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Preferred Color</span>
              <select
                value={preferredColor}
                onChange={(e) => setPreferredColor(e.target.value as 'White' | 'Black' | 'Balanced')}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                <option value="Balanced">Balanced</option>
                <option value="White">White</option>
                <option value="Black">Black</option>
              </select>
            </label>
            <label className="block text-xs space-y-1">
              <span className="font-medium text-neutral-700 dark:text-neutral-300">Assign Club</span>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm"
              >
                <option value="">Free Agent</option>
                {world.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-xs space-y-1">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">Chess Identity & Bio</span>
            <input
              type="text"
              value={chessIdentity}
              onChange={(e) => setChessIdentity(e.target.value)}
              placeholder="Describe their chess philosophy and career background..."
              className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Register Player
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Roster List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                aria-label="Search players"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search AI players..."
                className="w-full pl-8 pr-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#15181C] text-xs"
              />
            </div>
            <select
              aria-label="Filter by playing style"
              value={styleFilter}
              onChange={(e) => setStyleFilter(e.target.value)}
              className="px-2.5 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#15181C] text-xs max-w-[140px]"
            >
              <option value="ALL">All Styles</option>
              {STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] divide-y divide-neutral-200 dark:divide-neutral-800 max-h-[640px] overflow-y-auto">
            {filteredPlayers.map((p) => {
              const isSelected = activePlayer?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlayerId(p.id)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-neutral-100 dark:bg-neutral-800/80'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                      {p.flag} {p.name}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                      {p.style} · {p.strengthLevel}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular text-sm font-semibold">{p.ratings.classical}</div>
                    <div className="text-[11px] text-neutral-500">{p.age}y</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Detailed Player Profile */}
        <div className="lg:col-span-8">
          {!activePlayer || !careerStats ? (
            <div className="p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] text-center text-sm text-neutral-500">
              Select an AI competitor to inspect their full dossier.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Identity Card */}
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      {activePlayer.flag} {activePlayer.nationality} · Age {activePlayer.age} · {activePlayer.development.arcStage} · Color Bias: {activePlayer.preferredColor}
                      {activePlayer.isLegend ? ' · Fictional Historical Archetype' : ''}
                    </div>
                    <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100 mt-1">
                      {activePlayer.name}
                    </h2>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1.5">
                      {activePlayer.chessIdentity}
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                      Preferred color applies a bounded initiative/defense adjustment in local alpha-beta search (Depth 1–6, node-budgeted for fast offline play).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => trainPlayer(activePlayer.id, activePlayer.development.trainingFocus)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C9A24E]" />
                      Train Focus
                    </button>
                    {!activePlayer.hallOfFameInducted && (
                      <button
                        type="button"
                        onClick={() => inductHallOfFame(activePlayer.id)}
                        className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        Induct HOF
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => retireTogglePlayer(activePlayer.id)}
                      className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      {activePlayer.retired ? 'Reinstate' : 'Retire'}
                    </button>
                  </div>
                </div>

                {/* Ratings & Career Overview */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-4">
                  <div>
                    <div className="text-xs text-neutral-500 inline-flex items-center gap-1">
                      <span>Classical</span>
                      <GlossaryHint termKey="rd" />
                    </div>
                    <div className="text-xl font-mono-tabular font-semibold">{activePlayer.ratings.classical}</div>
                    <div className="text-[11px] text-neutral-500">
                      Peak {activePlayer.ratings.peakClassical} · RD {Math.round(activePlayer.ratings.rd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Rapid</div>
                    <div className="text-xl font-mono-tabular font-semibold">{activePlayer.ratings.rapid}</div>
                    <div className="text-[11px] text-neutral-500">Potential {activePlayer.development.potentialRating}</div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Blitz</div>
                    <div className="text-xl font-mono-tabular font-semibold">{activePlayer.ratings.blitz}</div>
                    <div className="text-[11px] text-neutral-500">Form {activePlayer.development.form >= 0 ? `+${activePlayer.development.form}` : activePlayer.development.form}</div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Official W-D-L</div>
                    <div className="text-xl font-mono-tabular font-semibold">
                      {careerStats.wins}-{careerStats.draws}-{careerStats.losses}
                    </div>
                    <div className="text-[11px] text-neutral-500">{careerStats.winRate}% Score</div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Titles & Club</div>
                    <div className="text-xl font-mono-tabular font-semibold">{activePlayer.titles.length}</div>
                    <div className="text-[11px] text-neutral-500 truncate">
                      {world.teams.find((t) => t.id === activePlayer.contract.teamId)?.shortCode ?? 'Free Agent'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Attributes & Verified Career Splits */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Chess Intelligence Profile
                  </h3>
                  <div className="space-y-2.5">
                    {attrKeys.map(({ key, label }) => {
                      const val = activePlayer.attributes[key];
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-neutral-600 dark:text-neutral-300">{label}</span>
                            <span className="font-mono-tabular font-semibold">{val}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                            <div
                              className="h-full bg-neutral-900 dark:bg-[#C9A24E]"
                              style={{ width: `${val}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Verified Splits & Adaptation Report
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                      <div className="text-neutral-500">White Performance</div>
                      <div className="font-mono-tabular font-semibold mt-0.5">
                        {careerStats.whiteWins}-{careerStats.whiteDraws}-{careerStats.whiteLosses} ({careerStats.whiteGames}g)
                      </div>
                    </div>
                    <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                      <div className="text-neutral-500">Black Performance</div>
                      <div className="font-mono-tabular font-semibold mt-0.5">
                        {careerStats.blackWins}-{careerStats.blackDraws}-{careerStats.blackLosses} ({careerStats.blackGames}g)
                      </div>
                    </div>
                    <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                      <div className="text-neutral-500">Longest Unbeaten</div>
                      <div className="font-mono-tabular font-semibold mt-0.5">
                        {careerStats.longestUnbeatenStreak} games
                      </div>
                    </div>
                    <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800">
                      <div className="text-neutral-500">Avg Game Length</div>
                      <div className="font-mono-tabular font-semibold mt-0.5">
                        {careerStats.averageGameLength} moves
                      </div>
                    </div>
                  </div>

                  {careerStats.bestVictory && (
                    <div className="text-xs">
                      <span className="font-medium text-neutral-700 dark:text-neutral-300">Best Victory: </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGameId(careerStats.bestVictory!.gameId);
                          setActiveSection('archives');
                        }}
                        className="underline text-neutral-900 dark:text-[#C9A24E] cursor-pointer"
                      >
                        vs {playerMap.get(careerStats.bestVictory.opponentId)?.name} ({careerStats.bestVictory.opponentRating})
                      </button>
                    </div>
                  )}

                  <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                      Personal Weakness & Training Directive
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300">
                      {activePlayer.development.recommendedTraining}
                    </p>
                    {activePlayer.development.identifiedWeaknesses.length > 0 && (
                      <div className="text-xs text-amber-700 dark:text-amber-400">
                        Observed Weaknesses: {activePlayer.development.identifiedWeaknesses.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Opponent Scouting Memory & Documentary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#C9A24E]" />
                    Adaptive Opponent Scouting Memory
                  </h3>
                  {Object.values(activePlayer.memories).length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No opponent scouting files recorded yet. Memory builds automatically after completed games.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-72 overflow-y-auto">
                      {Object.values(activePlayer.memories).map((mem) => {
                        const opp = playerMap.get(mem.opponentId);
                        const whiteEcos = Object.entries(mem.observedOpeningsWhite).slice(0, 3);
                        const blackEcos = Object.entries(mem.observedOpeningsBlack).slice(0, 3);
                        return (
                          <div key={mem.opponentId} className="text-xs border-b border-neutral-100 dark:border-neutral-800 pb-3 last:border-0 space-y-1.5">
                            <div className="flex justify-between font-medium text-neutral-900 dark:text-neutral-100">
                              <span>vs {opp?.name ?? mem.opponentId}</span>
                              <span className="font-mono-tabular">
                                {mem.wins}-{mem.draws}-{mem.losses} · Prep {mem.prepLevel}%
                              </span>
                            </div>
                            <div className="h-1 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                              <div
                                className="h-full bg-[#C9A24E]"
                                style={{ width: `${Math.min(100, mem.prepLevel)}%` }}
                              />
                            </div>
                            <div className="text-neutral-500 dark:text-neutral-400">
                              {mem.tacticalVulnerabilityNote}
                            </div>
                            {(whiteEcos.length > 0 || blackEcos.length > 0) && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5 font-mono-tabular text-[11px]">
                                {whiteEcos.map(([eco, cnt]) => (
                                  <span
                                    key={`w_${eco}`}
                                    className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200"
                                  >
                                    W:{eco} ({cnt})
                                  </span>
                                ))}
                                {blackEcos.map(([eco, cnt]) => (
                                  <span
                                    key={`b_${eco}`}
                                    className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-300"
                                  >
                                    B:{eco} ({cnt})
                                  </span>
                                ))}
                              </div>
                            )}
                            {mem.preparedCounterLine && (
                              <div className="text-amber-700 dark:text-amber-400 font-medium">
                                Prepared Counter Line: ECO {mem.preparedCounterLine}
                              </div>
                            )}
                            {mem.adaptationNotes.length > 0 && (
                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                Evidence: {mem.adaptationNotes.slice(-2).join(' · ')}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#15181C] p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Career Documentary & Rating Ledger
                  </h3>
                  <div className="space-y-3 max-h-60 overflow-y-auto">
                    {documentary.map((ch) => (
                      <div key={ch.chapter} className="text-xs space-y-0.5">
                        <div className="text-neutral-500 font-medium">{ch.chapter}</div>
                        <div className="font-semibold text-neutral-900 dark:text-neutral-100">{ch.title}</div>
                        <div className="text-neutral-600 dark:text-neutral-300 leading-relaxed">{ch.detail}</div>
                      </div>
                    ))}
                    {activePlayer.ratings.history.length > 0 && (
                      <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-1">
                        <div className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                          Recent Rating Ledger Entries
                        </div>
                        {[...activePlayer.ratings.history]
                          .slice(-6)
                          .reverse()
                          .map((snap, idx) => (
                            <div
                              key={`${snap.gameId}_${idx}`}
                              className="flex items-center justify-between text-[11px] text-neutral-500 font-mono-tabular"
                            >
                              <span>
                                S{snap.season} · {snap.category} ({snap.reason ?? 'Match'})
                              </span>
                              <span>
                                {snap.rating} ({snap.delta >= 0 ? `+${snap.delta}` : snap.delta})
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
