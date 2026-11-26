import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Chess } from 'chess.js';
import {
  AIPlayer,
  AITeam,
  GameRecord,
  GameResult,
  LiveMatchState,
  MoveEntry,
  PlayerAttributes,
  PlayingStyle,
  RatingSystemType,
  TerminationReason,
  TiebreakCriterion,
  TimeControlConfig,
  Tournament,
  TournamentFormat,
  TournamentScope,
  UniverseWorld,
  UserSettings,
} from '../types/chess';
import {
  createAIPlayerFromTemplate,
  createDefaultUniverse,
  computeSeasonAwards,
  deduplicateGames,
  DEFAULT_SETTINGS,
  extractTacticalChallenges,
  generateChessLegendArchetypes,
  generatePressForTournament,
  generateYouthProspect,
  STANDARD_TIME_CONTROLS,
} from '../simulation/universe';
import {
  advanceTournamentIfRoundComplete,
  applyWithdrawalOrDisqualification,
  computeTournamentStandings,
  initializeTournamentSchedule,
} from '../simulation/tournaments';
import { applyMatchRatingUpdates, attachRatingDeltasToGame, getPlayerRating } from '../simulation/ratings';
import { learnFromCompletedGame, progressPlayerSeason, runTrainingSession } from '../simulation/adaptation';
import {
  applyAutonomousCoachCycle,
  assignTeamCaptain,
  computeTransferSigningFee,
  evaluateTeamByCoach,
  movePlayerBetweenLineupAndReserve,
  reorderTeamBoardOrder,
} from '../simulation/teams';
import { evaluateAutoCompletedObjectives } from '../simulation/objectives';
import { buildPgnDocument, getArbiterStatus, parseImportedPgn } from '../engine/arbiter';
import { classifyOpening } from '../engine/openings';
import { engineWorkerClient } from '../engine/workerClient';
import {
  deleteWorldById,
  exportWorldToJson,
  importWorldFromJson,
  listSaveSlots,
  loadSettings,
  loadWorldById,
  loadWorldOrCreateDefault,
  SaveResult,
  SaveSlotSummary,
  saveSettings,
  saveWorld,
} from '../storage/db';
import {
  adjudicateSafetyCapPosition,
  canAddLiveMatch,
  collectRoundPendingPairingsForBatch,
  isTrueFinalRoundName,
  reconcileLiveMatchWorldState,
  syncLivePauseStatus,
} from '../engine/liveMatchState';
import { soundEngine } from '../audio/soundEngine';

export type NavSection =
  | 'dashboard'
  | 'rankings'
  | 'players'
  | 'teams'
  | 'tournaments'
  | 'live'
  | 'rivalries'
  | 'careers'
  | 'archives'
  | 'training'
  | 'world'
  | 'settings';

interface CreatePlayerInput {
  name: string;
  nationality: string;
  flag: string;
  age: number;
  initialRating: number;
  potentialRating: number;
  style: PlayingStyle;
  preferredColor: 'White' | 'Black' | 'Balanced';
  chessIdentity: string;
  teamId?: string | null;
}

interface CreateTournamentInput {
  name: string;
  format: TournamentFormat;
  scope: TournamentScope;
  timeControlKey: keyof typeof STANDARD_TIME_CONTROLS;
  rounds: number;
  minRating: number;
  maxRating: number;
  participantIds: string[];
  isTeamTournament: boolean;
  boardsPerTeamMatch: number;
  prizePool: number;
  seedingMode?: Tournament['rules']['seedingMode'];
  tiebreakOrder?: TiebreakCriterion[];
  colorBalance?: boolean;
  allowDraws?: boolean;
  multiStageQualifiersPerGroup?: number;
}

interface CreateCustomWorldInput {
  name: string;
  seed?: number;
  ratingSystem?: RatingSystemType;
  spectatorOnlyMode?: boolean;
}

interface UniverseContextValue {
  ready: boolean;
  world: UniverseWorld;
  settings: UserSettings;
  saveSlots: SaveSlotSummary[];
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  selectedPlayerId: string | null;
  setSelectedPlayerId: (id: string | null) => void;
  selectedTeamId: string | null;
  setSelectedTeamId: (id: string | null) => void;
  selectedTournamentId: string | null;
  setSelectedTournamentId: (id: string | null) => void;
  selectedGameId: string | null;
  setSelectedGameId: (id: string | null) => void;
  simulationBusy: boolean;
  simulationPaused: boolean;
  simulationStatusText: string;
  togglePauseBatchSimulation: () => void;
  cancelBatchSimulation: () => void;
  livePaused: boolean;
  setLivePaused: (p: boolean) => void;
  dismissLiveMatch: (pairingId: string) => void;
  autoEvolve: boolean;
  setAutoEvolve: (v: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  lastSaveStatus: SaveResult;

  // Settings & Save Slots
  updateSettings: (patch: Partial<UserSettings>) => void;
  togglePinnedRivalry: (rivalryId: string) => void;
  completeObjective: (objectiveId: string) => void;
  dismissObjectives: (dismissed: boolean) => void;
  switchWorldSlot: (id: string) => Promise<void>;
  createNewWorld: (name: string) => Promise<void>;
  createCustomWorld: (input: CreateCustomWorldInput) => Promise<void>;
  deleteWorldSlot: (id: string) => Promise<void>;
  exportWorldJson: () => string;
  importWorldJson: (jsonText: string) => Promise<{ ok: boolean; error?: string }>;
  resetCurrentWorld: () => Promise<void>;

  // Live & Batch Simulation
  startLiveRoundMatches: (tournamentId: string) => void;
  startSingleLivePairing: (tournamentId: string, pairingId: string) => void;
  simulateRound: (tournamentId: string) => Promise<void>;
  simulateTournament: (tournamentId: string) => Promise<void>;
  advanceSeason: () => Promise<void>;

  // Commissioner CRUD
  createPlayer: (input: CreatePlayerInput) => AIPlayer;
  trainPlayer: (playerId: string, focus: keyof PlayerAttributes) => void;
  retireTogglePlayer: (playerId: string) => void;
  createTeam: (input: {
    name: string;
    shortCode: string;
    motto: string;
    philosophy: AITeam['philosophy'];
    coachName: string;
    primaryColor: string;
    secondaryColor: string;
  }) => AITeam;
  transferPlayerToTeam: (playerId: string, teamId: string | null) => { ok: boolean; error?: string };
  reorderTeamBoard: (teamId: string, playerId: string, direction: 'up' | 'down') => void;
  swapTeamReserve: (teamId: string, playerId: string, toMain: boolean) => { ok: boolean; error?: string };
  setTeamCaptain: (teamId: string, playerId: string) => void;
  runCoachOptimization: (teamId: string) => void;
  createTournament: (input: CreateTournamentInput) => Tournament;
  archiveTournament: (tournamentId: string) => void;
  deleteTournament: (tournamentId: string) => void;
  withdrawParticipant: (tournamentId: string, participantId: string, mode?: 'withdraw' | 'disqualify') => void;
  importPgnGame: (
    pgnText: string,
    options?: {
      whitePlayerId?: string | 'external';
      blackPlayerId?: string | 'external';
      includeInOfficialStats?: boolean;
    }
  ) => { ok: boolean; error?: string };
  addYouthProspects: (count?: number) => void;
  addChessLegends: () => void;
  inductHallOfFame: (playerId: string) => void;
}

const UniverseContext = createContext<UniverseContextValue | null>(null);

export const UniverseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [world, setWorld] = useState<UniverseWorld>(() => createDefaultUniverse());
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>([]);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [simulationBusy, setSimulationBusy] = useState(false);
  const [simulationPaused, setSimulationPaused] = useState(false);
  const [simulationStatusText, setSimulationStatusText] = useState('');
  const [livePaused, setLivePausedState] = useState(false);
  const [autoEvolve, setAutoEvolve] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastSaveStatus, setLastSaveStatus] = useState<SaveResult>({
    ok: true,
    backend: 'indexeddb',
  });

  const worldRef = useRef(world);
  worldRef.current = world;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const livePausedRef = useRef(livePaused);
  livePausedRef.current = livePaused;
  const steppingMatchesRef = useRef(new Set<string>());
  const batchBusyRef = useRef(false);
  const batchPausedRef = useRef(false);
  const batchCancelRef = useRef(false);

  const togglePauseBatchSimulation = useCallback(() => {
    setSimulationPaused((prev) => {
      const next = !prev;
      batchPausedRef.current = next;
      return next;
    });
  }, []);

  const cancelBatchSimulation = useCallback(() => {
    batchCancelRef.current = true;
    batchPausedRef.current = false;
    setSimulationPaused(false);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3400);
  }, []);

  const setLivePaused = useCallback((paused: boolean) => {
    setLivePausedState(paused);
    livePausedRef.current = paused;
    setWorld((prev) => ({
      ...prev,
      activeLiveMatches: syncLivePauseStatus(prev.activeLiveMatches, paused),
    }));
  }, []);

  const dismissLiveMatch = useCallback((pairingId: string) => {
    setWorld((prev) => {
      const target = prev.activeLiveMatches.find((m) => m.pairingId === pairingId);
      const nextLive = prev.activeLiveMatches.filter((m) => m.pairingId !== pairingId);
      if (!target || target.status === 'Finished') {
        return { ...prev, activeLiveMatches: nextLive };
      }
      // Closing an unfinished live board returns its pairing back to Pending cleanly
      return {
        ...prev,
        tournaments: prev.tournaments.map((t) =>
          t.id === target.tournamentId
            ? {
                ...t,
                rounds: t.rounds.map((r) => ({
                  ...r,
                  pairings: r.pairings.map((p) =>
                    p.id === pairingId && p.status === 'Live'
                      ? { ...p, status: 'Pending' as const }
                      : p
                  ),
                })),
              }
            : t
        ),
        activeLiveMatches: nextLive,
      };
    });
  }, []);

  // Initial Hydration from IndexedDB / localStorage reconciliation + orphaned live pairing recovery
  useEffect(() => {
    let active = true;
    (async () => {
      const [rawLoadedWorld, loadedSettings, slots] = await Promise.all([
        loadWorldOrCreateDefault(),
        loadSettings(),
        listSaveSlots(),
      ]);
      if (!active) return;
      const loadedWorld = reconcileLiveMatchWorldState(rawLoadedWorld);
      const hasPausedOnly =
        loadedWorld.activeLiveMatches.length > 0 &&
        loadedWorld.activeLiveMatches.every((m) => m.status === 'Paused');
      setLivePausedState(hasPausedOnly);
      livePausedRef.current = hasPausedOnly;
      setWorld(loadedWorld);
      setSettings(loadedSettings);
      setSaveSlots(slots);
      setSelectedTournamentId(loadedWorld.tournaments[0]?.id ?? null);
      setSelectedPlayerId(loadedWorld.players[0]?.id ?? null);
      setSelectedTeamId(loadedWorld.teams[0]?.id ?? null);
      soundEngine.updateSettings(loadedSettings);
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Apply Theme, Text Size, High Contrast, Reduced Motion (respecting OS prefers-reduced-motion) to <html>
  useEffect(() => {
    const root = document.documentElement;
    const darkMq =
      typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const motionMq =
      typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    const applyDomPrefs = () => {
      const isDark =
        settings.theme === 'dark' || (settings.theme === 'system' && Boolean(darkMq?.matches));
      const osReducedMotion = Boolean(motionMq?.matches);
      root.classList.toggle('dark', isDark);
      root.classList.toggle('high-contrast', settings.highContrast);
      root.classList.toggle(
        'reduced-motion',
        settings.animationQuality !== 'full' || osReducedMotion
      );
      root.style.setProperty(
        '--ui-scale',
        settings.textSize === 'sm' ? '0.92' : settings.textSize === 'lg' ? '1.08' : '1'
      );
    };

    applyDomPrefs();
    soundEngine.updateSettings(settings);

    darkMq?.addEventListener('change', applyDomPrefs);
    motionMq?.addEventListener('change', applyDomPrefs);
    return () => {
      darkMq?.removeEventListener('change', applyDomPrefs);
      motionMq?.removeEventListener('change', applyDomPrefs);
    };
  }, [settings]);

  // Auto-evaluate optional zero-penalty Commissioner Objectives smoothly
  useEffect(() => {
    if (!ready) return;
    const nextDone = evaluateAutoCompletedObjectives(
      world,
      settings,
      world.completedObjectives ?? []
    );
    const prevDone = world.completedObjectives ?? [];
    if (
      nextDone.length !== prevDone.length ||
      nextDone.some((id) => !prevDone.includes(id))
    ) {
      setWorld((prev) => ({
        ...prev,
        completedObjectives: nextDone,
      }));
    }
  }, [
    ready,
    world.activeLiveMatches.length,
    world.tournaments,
    world.games.length,
    world.players,
    world.season,
    world.completedObjectives,
    settings,
  ]);

  // Auto-save world debounced to IndexedDB/localStorage with failure reporting
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void saveWorld(world).then((res) => {
        setLastSaveStatus(res);
        void listSaveSlots().then(setSaveSlots);
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [world, ready]);

  // Warn before closing tab if last save failed
  useEffect(() => {
    if (lastSaveStatus.ok) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [lastSaveStatus.ok]);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const togglePinnedRivalry = useCallback((rivalryId: string) => {
    setSettings((prev) => {
      const cur = prev.pinnedRivalryIds ?? [];
      const exists = cur.includes(rivalryId);
      const nextPinned = exists
        ? cur.filter((id) => id !== rivalryId)
        : [rivalryId, ...cur].slice(0, 8);
      const next = { ...prev, pinnedRivalryIds: nextPinned };
      void saveSettings(next);
      return next;
    });
  }, []);

  const completeObjective = useCallback((objectiveId: string) => {
    setWorld((prev) => ({
      ...prev,
      completedObjectives: Array.from(new Set([...(prev.completedObjectives ?? []), objectiveId])),
    }));
  }, []);

  const dismissObjectives = useCallback((dismissed: boolean) => {
    setWorld((prev) => ({
      ...prev,
      dismissedObjectives: dismissed,
    }));
  }, []);

  // Helper to commit a finished game cleanly into the world (single source of truth)
  const commitCompletedGameToWorld = useCallback(
    (prevWorld: UniverseWorld, rawGame: GameRecord, pairingId?: string): UniverseWorld => {
      // Prevent duplicate game IDs or double-committing an already-completed pairing
      if (prevWorld.games.some((g) => g.id === rawGame.id)) {
        return prevWorld;
      }
      if (pairingId) {
        const tour = prevWorld.tournaments.find((t) => t.id === rawGame.tournamentId);
        const existingPairing = tour?.rounds.flatMap((r) => r.pairings).find((p) => p.id === pairingId);
        if (existingPairing?.status === 'Completed') {
          return prevWorld;
        }
      }

      const playerMap = new Map(prevWorld.players.map((p) => [p.id, p]));
      const white = playerMap.get(rawGame.whiteId);
      const black = playerMap.get(rawGame.blackId);
      if (!white || !black) return prevWorld;

      const rUpd = applyMatchRatingUpdates({
        white,
        black,
        result: rawGame.result,
        category: rawGame.timeControl.category,
        ratingSystem: settingsRef.current.ratingSystem,
        gameId: rawGame.id,
        season: rawGame.season,
      });

      const finalizedGame = attachRatingDeltasToGame(rawGame, rUpd.whiteDelta, rUpd.blackDelta);
      const learnedWhite = learnFromCompletedGame(rUpd.updatedWhite, rUpd.updatedBlack, finalizedGame);
      const learnedBlack = learnFromCompletedGame(rUpd.updatedBlack, rUpd.updatedWhite, finalizedGame);

      const nextPlayers = prevWorld.players.map((p) =>
        p.id === learnedWhite.id ? learnedWhite : p.id === learnedBlack.id ? learnedBlack : p
      );

      const nextGames = deduplicateGames([...prevWorld.games, finalizedGame]);
      let nextPress = [...prevWorld.press];
      let nextTeams = [...prevWorld.teams];
      const nextPlayersWithTitles = [...nextPlayers];

      const nextTournaments = prevWorld.tournaments.map((t) => {
        if (t.id !== finalizedGame.tournamentId) return t;
        const wasCompleted = t.status === 'Completed';
        const updatedRounds = t.rounds.map((r) => ({
          ...r,
          pairings: r.pairings.map((pr) => {
            const matchById = pairingId ? pr.id === pairingId : false;
            const matchByPlayers =
              pr.roundNumber === finalizedGame.roundNumber &&
              pr.whiteId === finalizedGame.whiteId &&
              pr.blackId === finalizedGame.blackId &&
              pr.status !== 'Completed';
            if (matchById || matchByPlayers) {
              return {
                ...pr,
                status: 'Completed' as const,
                gameId: finalizedGame.id,
                result: finalizedGame.result,
                isSystemSafetyCapped: finalizedGame.isSystemSafetyCapped,
              };
            }
            return pr;
          }),
        }));

        const advanced = advanceTournamentIfRoundComplete(
          { ...t, rounds: updatedRounds },
          nextPlayersWithTitles,
          nextTeams,
          nextGames
        );

        if (!wasCompleted && advanced.status === 'Completed' && advanced.championId) {
          // Award championship title & prize money
          if (advanced.rules.isTeamTournament) {
            nextTeams = nextTeams.map((tm) =>
              tm.id === advanced.championId
                ? {
                    ...tm,
                    championships: tm.championships + 1,
                    reputation: Math.min(100, tm.reputation + 4),
                    budget: tm.budget + advanced.rules.prizePool,
                  }
                : tm
            );
          } else {
            const idx = nextPlayersWithTitles.findIndex((pl) => pl.id === advanced.championId);
            if (idx >= 0) {
              const champ = nextPlayersWithTitles[idx];
              nextPlayersWithTitles[idx] = {
                ...champ,
                titles: [...champ.titles, `${advanced.name} (S${advanced.season})`],
                prizeMoney: champ.prizeMoney + advanced.rules.prizePool,
                reputation: Math.min(100, champ.reputation + 5),
              };
            }
          }
          const tPress = generatePressForTournament(
            advanced,
            nextPlayersWithTitles,
            nextTeams,
            nextGames
          );
          nextPress = [...tPress, ...nextPress].slice(0, 60);
          soundEngine.playVictoryFanfare();
        }
        return advanced;
      });

      const nextChallenges = extractTacticalChallenges(nextGames, nextPlayersWithTitles, 20);

      return {
        ...prevWorld,
        players: nextPlayersWithTitles,
        teams: nextTeams,
        tournaments: nextTournaments,
        games: nextGames,
        press: nextPress,
        challenges: nextChallenges,
      };
    },
    []
  );

  // Live Match Step Loop (runs concurrent boards smoothly via Web Worker)
  useEffect(() => {
    if (!ready) return;

    const delayMs =
      settings.simulationSpeed === 'realtime'
        ? 1050
        : settings.simulationSpeed === 'fast'
        ? 360
        : settings.simulationSpeed === 'very-fast'
        ? 110
        : 45;

    const timer = window.setInterval(() => {
      if (livePausedRef.current) return;
      const curWorld = worldRef.current;
      const activeMatches = curWorld.activeLiveMatches.filter((m) => m.status === 'Active');
      if (activeMatches.length === 0) return;

      for (const live of activeMatches) {
        if (steppingMatchesRef.current.has(live.pairingId)) continue;
        steppingMatchesRef.current.add(live.pairingId);

        (async () => {
          try {
            const w = curWorld.players.find((p) => p.id === live.whiteId);
            const b = curWorld.players.find((p) => p.id === live.blackId);
            if (!w || !b) return;

            const chess = new Chess(live.fen);
            const preStatus = getArbiterStatus(chess);
            if (preStatus.isOver && preStatus.result && preStatus.termination) {
              finalizeLiveBoard(live, preStatus.result, preStatus.termination);
              return;
            }

            const turn = chess.turn();
            const activePlayer = turn === 'w' ? w : b;
            const oppPlayer = turn === 'w' ? b : w;
            const sanHistory = live.moves.map((m) => m.san);
            const remClock = turn === 'w' ? live.whiteClockMs : live.blackClockMs;

            const decision = await engineWorkerClient.chooseMoveAsync({
              fen: live.fen,
              sanHistory,
              player: activePlayer,
              opponent: oppPlayer,
              opponentMemory: activePlayer.memories[oppPlayer.id],
              strengthScale: settingsRef.current.defaultAiStrengthScale,
              timeLimitMs: Math.min(350, settingsRef.current.aiThinkingTimeMs),
              remainingClockMs: remClock,
              incrementMs: live.timeControl.incrementSeconds * 1000,
              timeControlCategory: live.timeControl.category,
              performanceMode: settingsRef.current.performanceMode,
            });

            // Re-apply full move sequence in Chess to keep threefold repetition history intact!
            const replayChess = new Chess();
            for (const prevM of live.moves) {
              replayChess.move(prevM.san);
            }
            const applied = replayChess.move(decision.moveSan);
            if (!applied) return;

            let wClock = live.whiteClockMs;
            let bClock = live.blackClockMs;
            const incMs = live.timeControl.incrementSeconds * 1000;
            if (turn === 'w') {
              wClock = Math.max(0, wClock - decision.thinkTimeMs);
              if (wClock === 0) {
                finalizeLiveBoard(live, '0-1', 'Time Forfeit');
                return;
              }
              wClock += incMs;
            } else {
              bClock = Math.max(0, bClock - decision.thinkTimeMs);
              if (bClock === 0) {
                finalizeLiveBoard(live, '1-0', 'Time Forfeit');
                return;
              }
              bClock += incMs;
            }

            const prevEval = live.moves[live.moves.length - 1]?.evalCp ?? 0;
            const swing = turn === 'w' ? decision.evalCp - prevEval : prevEval - decision.evalCp;
            const newMove: MoveEntry = {
              ply: live.moves.length + 1,
              san: applied.san,
              uci: `${applied.from}${applied.to}${applied.promotion ?? ''}`,
              fenAfter: replayChess.fen(),
              evalCp: decision.evalCp,
              whiteClockMs: wClock,
              blackClockMs: bClock,
              thinkTimeMs: decision.thinkTimeMs,
              commentary: decision.commentary,
              isBook: decision.isBook,
              isBlunder: !decision.isBook && swing < -180,
            };

            const nextMoves = [...live.moves, newMove];
            const opening = classifyOpening(nextMoves.map((m) => m.san));
            const postStatus = getArbiterStatus(replayChess);

            // Sound effect for primary board (board #1 or first active)
            if (activeMatches[0]?.pairingId === live.pairingId) {
              if (postStatus.termination === 'Checkmate') soundEngine.playCheckmate();
              else if (postStatus.inCheck) soundEngine.playCheck();
              else if (applied.captured) soundEngine.playCapture();
              else soundEngine.playMove();
            }

            if (postStatus.isOver && postStatus.result && postStatus.termination) {
              finalizeLiveBoard(
                {
                  ...live,
                  fen: replayChess.fen(),
                  moves: nextMoves,
                  whiteClockMs: wClock,
                  blackClockMs: bClock,
                  evalCp: decision.evalCp,
                  openingEco: opening.eco,
                  openingName: opening.name,
                },
                postStatus.result,
                postStatus.termination
              );
            } else if (nextMoves.length >= 250) {
              const policy = settingsRef.current.safetyCapPolicy ?? 'exclude';
              const safetyResult: GameResult =
                policy === 'adjudicate' ? adjudicateSafetyCapPosition(decision.evalCp) : '*';
              finalizeLiveBoard(
                {
                  ...live,
                  fen: replayChess.fen(),
                  moves: nextMoves,
                  whiteClockMs: wClock,
                  blackClockMs: bClock,
                  evalCp: decision.evalCp,
                  openingEco: opening.eco,
                  openingName: opening.name,
                },
                safetyResult,
                'System Safety Limit',
                {
                  isSystemSafetyCapped: true,
                  adjudicatedFromSafetyCap: policy === 'adjudicate',
                  excludedFromOfficialStats: policy !== 'adjudicate',
                }
              );
            } else {
              setWorld((prev) => ({
                ...prev,
                activeLiveMatches: prev.activeLiveMatches.map((m) =>
                  m.pairingId === live.pairingId && m.status === 'Active'
                    ? {
                        ...m,
                        fen: replayChess.fen(),
                        moves: nextMoves,
                        whiteClockMs: wClock,
                        blackClockMs: bClock,
                        evalCp: decision.evalCp,
                        openingEco: opening.eco,
                        openingName: opening.name,
                        thinkingSide: replayChess.turn(),
                        thinkingNote: decision.commentary,
                      }
                    : m
                ),
              }));
            }
          } finally {
            steppingMatchesRef.current.delete(live.pairingId);
          }
        })();
      }
    }, delayMs);

    const finalizeLiveBoard = (
      live: LiveMatchState,
      result: GameResult,
      termination: TerminationReason,
      safetyMeta?: {
        isSystemSafetyCapped?: boolean;
        adjudicatedFromSafetyCap?: boolean;
        excludedFromOfficialStats?: boolean;
      }
    ) => {
      const curWorld = worldRef.current;
      const w = curWorld.players.find((p) => p.id === live.whiteId);
      const b = curWorld.players.find((p) => p.id === live.blackId);
      if (!w || !b) return;

      const tour = curWorld.tournaments.find((t) => t.id === live.tournamentId);
      const round = tour?.rounds.find((r) => r.roundNumber === live.roundNumber);
      const isFinalMatch = isTrueFinalRoundName(round?.name);
      const wRat = Math.round(getPlayerRating(w, live.timeControl.category));
      const bRat = Math.round(getPlayerRating(b, live.timeControl.category));
      const gameId = `g_${live.tournamentId}_r${live.roundNumber}_b${live.boardNumber}_${Date.now()}`;

      const pgn = buildPgnDocument({
        event: live.tournamentName,
        date: `Season ${curWorld.season}`,
        round: live.roundNumber,
        white: w.name,
        black: b.name,
        whiteElo: wRat,
        blackElo: bRat,
        result,
        eco: live.openingEco,
        opening: live.openingName,
        timeControlLabel: live.timeControl.label,
        termination,
        sanMoves: live.moves.map((m) => m.san),
      });

      const record: GameRecord = {
        id: gameId,
        tournamentId: live.tournamentId,
        tournamentName: live.tournamentName,
        roundNumber: live.roundNumber,
        season: curWorld.season,
        boardNumber: live.boardNumber,
        whiteId: w.id,
        blackId: b.id,
        whiteTeamId: live.whiteTeamId,
        blackTeamId: live.blackTeamId,
        whiteRatingBefore: wRat,
        blackRatingBefore: bRat,
        whiteRatingDelta: 0,
        blackRatingDelta: 0,
        result,
        termination,
        timeControl: live.timeControl,
        eco: live.openingEco,
        openingName: live.openingName,
        moves: live.moves,
        pgn,
        initialFen: new Chess().fen(),
        finalFen: live.fen,
        plyCount: live.moves.length,
        durationSeconds: Math.max(
          15,
          Math.round(
            live.timeControl.initialSeconds * 2 -
              (live.whiteClockMs + live.blackClockMs) / 1000
          )
        ),
        playedAt: Date.now(),
        isFinalMatch,
        isNotableUpset:
          !safetyMeta?.excludedFromOfficialStats &&
          ((result === '1-0' && wRat + 140 < bRat) || (result === '0-1' && bRat + 140 < wRat)),
        isSystemSafetyCapped: safetyMeta?.isSystemSafetyCapped,
        adjudicatedFromSafetyCap: safetyMeta?.adjudicatedFromSafetyCap,
        excludedFromOfficialStats: safetyMeta?.excludedFromOfficialStats,
      };

      setWorld((prev) => {
        const committed = commitCompletedGameToWorld(prev, record, live.pairingId);
        return {
          ...committed,
          activeLiveMatches: committed.activeLiveMatches.map((m) =>
            m.pairingId === live.pairingId
              ? { ...live, status: 'Finished', result, termination, gameId }
              : m
          ),
        };
      });
    };

    return () => window.clearInterval(timer);
  }, [ready, settings.simulationSpeed, commitCompletedGameToWorld]);

  const startSingleLivePairing = useCallback(
    (tournamentId: string, pairingId: string) => {
      if (batchBusyRef.current) {
        showToast('Wait for active batch simulation to finish before launching a live board.');
        return;
      }
      const cur = worldRef.current;
      const tour = cur.tournaments.find((t) => t.id === tournamentId);
      if (!tour) return;
      const pairing = tour.rounds.flatMap((r) => r.pairings).find((p) => p.id === pairingId);
      if (!pairing || pairing.status === 'Completed' || pairing.whiteId === 'BYE' || pairing.blackId === 'BYE') {
        return;
      }

      const check = canAddLiveMatch(
        cur.activeLiveMatches,
        pairingId,
        settingsRef.current.maxConcurrentGames
      );
      if (!check.allowed) {
        showToast(check.reason ?? 'Max concurrent live boards reached.');
        setActiveSection('live');
        return;
      }
      if (check.alreadyExists) {
        setLivePaused(false);
        setActiveSection('live');
        return;
      }

      const startClockMs = tour.timeControl.initialSeconds * 1000;
      const liveMatch: LiveMatchState = {
        pairingId: pairing.id,
        tournamentId: tour.id,
        tournamentName: tour.name,
        roundNumber: pairing.roundNumber,
        boardNumber: pairing.boardNumber,
        whiteId: pairing.whiteId,
        blackId: pairing.blackId,
        whiteTeamId: pairing.whiteTeamId ?? null,
        blackTeamId: pairing.blackTeamId ?? null,
        timeControl: tour.timeControl,
        fen: new Chess().fen(),
        moves: [],
        whiteClockMs: startClockMs,
        blackClockMs: startClockMs,
        evalCp: 0,
        openingEco: 'A00',
        openingName: 'Starting Position',
        status: 'Active',
        thinkingSide: 'w',
        thinkingNote: 'Preparing opening repertoire...',
      };

      setLivePausedState(false);
      livePausedRef.current = false;
      setWorld((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) =>
          t.id === tournamentId
            ? {
                ...t,
                rounds: t.rounds.map((r) => ({
                  ...r,
                  pairings: r.pairings.map((p) =>
                    p.id === pairingId ? { ...p, status: 'Live' } : p
                  ),
                })),
              }
            : t
        ),
        activeLiveMatches: [
          ...syncLivePauseStatus(
            prev.activeLiveMatches.filter((m) => m.status !== 'Finished'),
            false
          ),
          liveMatch,
        ],
      }));
      setActiveSection('live');
    },
    [setLivePaused, showToast]
  );

  const startLiveRoundMatches = useCallback(
    (tournamentId: string) => {
      if (batchBusyRef.current) {
        showToast('Wait for active batch simulation to finish before launching live boards.');
        return;
      }
      const cur = reconcileLiveMatchWorldState(worldRef.current);
      const tour = cur.tournaments.find((t) => t.id === tournamentId);
      if (!tour) return;
      const round = tour.rounds[tour.currentRound - 1];
      if (!round) return;

      const existingRunning = cur.activeLiveMatches.filter((m) => m.status !== 'Finished');
      const availableSlots = Math.max(0, settingsRef.current.maxConcurrentGames - existingRunning.length);
      if (availableSlots === 0) {
        showToast(
          `Already running ${existingRunning.length} live board(s) (limit ${settingsRef.current.maxConcurrentGames}). Finish or close a board first.`
        );
        setActiveSection('live');
        return;
      }

      const runningIds = new Set(existingRunning.map((m) => m.pairingId));
      const pending = round.pairings
        .filter(
          (p) =>
            p.status === 'Pending' &&
            !runningIds.has(p.id) &&
            p.whiteId !== 'BYE' &&
            p.blackId !== 'BYE'
        )
        .slice(0, availableSlots);

      if (pending.length === 0) {
        if (existingRunning.length > 0) {
          setLivePaused(false);
          setActiveSection('live');
        } else {
          showToast('No pending pairings in current round.');
        }
        return;
      }

      const startClockMs = tour.timeControl.initialSeconds * 1000;
      const newLives: LiveMatchState[] = pending.map((p) => ({
        pairingId: p.id,
        tournamentId: tour.id,
        tournamentName: tour.name,
        roundNumber: p.roundNumber,
        boardNumber: p.boardNumber,
        whiteId: p.whiteId,
        blackId: p.blackId,
        whiteTeamId: p.whiteTeamId ?? null,
        blackTeamId: p.blackTeamId ?? null,
        timeControl: tour.timeControl,
        fen: new Chess().fen(),
        moves: [],
        whiteClockMs: startClockMs,
        blackClockMs: startClockMs,
        evalCp: 0,
        openingEco: 'A00',
        openingName: 'Starting Position',
        status: 'Active',
        thinkingSide: 'w',
        thinkingNote: 'Evaluating opening choices...',
      }));

      const liveIds = new Set(newLives.map((m) => m.pairingId));
      setLivePausedState(false);
      livePausedRef.current = false;
      setWorld((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) =>
          t.id === tournamentId
            ? {
                ...t,
                rounds: t.rounds.map((r) => ({
                  ...r,
                  pairings: r.pairings.map((p) =>
                    liveIds.has(p.id) ? { ...p, status: 'Live' } : p
                  ),
                })),
              }
            : t
        ),
        activeLiveMatches: [...syncLivePauseStatus(existingRunning, false), ...newLives],
      }));
      setActiveSection('live');
    },
    [setLivePaused, showToast]
  );

  const simulateRound = useCallback(
    async (tournamentId: string) => {
      if (batchBusyRef.current) return;
      batchBusyRef.current = true;
      batchPausedRef.current = false;
      batchCancelRef.current = false;
      setSimulationPaused(false);
      setSimulationBusy(true);
      try {
        let workingWorld = reconcileLiveMatchWorldState(worldRef.current);
        const tour = workingWorld.tournaments.find((t) => t.id === tournamentId);
        if (!tour || tour.status !== 'In Progress') return;
        const round = tour.rounds[tour.currentRound - 1];
        if (!round) return;

        const { pendingPairings, skippedLiveCount } = collectRoundPendingPairingsForBatch(
          tour,
          workingWorld.activeLiveMatches
        );

        if (pendingPairings.length === 0) {
          if (skippedLiveCount > 0) {
            showToast('Finish or close active live board(s) in this round before instant simulation.');
          } else {
            workingWorld = {
              ...workingWorld,
              tournaments: workingWorld.tournaments.map((t) =>
                t.id === tour.id
                  ? advanceTournamentIfRoundComplete(
                      t,
                      workingWorld.players,
                      workingWorld.teams,
                      workingWorld.games
                    )
                  : t
              ),
            };
            setWorld(workingWorld);
          }
          return;
        }

        let completedInBatch = 0;
        for (let i = 0; i < pendingPairings.length; i++) {
          while (batchPausedRef.current && !batchCancelRef.current) {
            setSimulationStatusText(
              `Paused ${tour.name} · Round ${round.roundNumber} (${completedInBatch}/${pendingPairings.length})`
            );
            await new Promise((r) => setTimeout(r, 120));
          }
          if (batchCancelRef.current) break;

          const p = pendingPairings[i];
          setSimulationStatusText(
            `Simulating ${tour.name} · Round ${round.roundNumber} (${i + 1}/${pendingPairings.length})`
          );
          const white = workingWorld.players.find((pl) => pl.id === p.whiteId);
          const black = workingWorld.players.find((pl) => pl.id === p.blackId);
          if (!white || !black) continue;

          const game = await engineWorkerClient.simulateGameAsync({
            gameId: `g_${tour.id}_r${round.roundNumber}_b${p.boardNumber}_${Date.now()}_${i}`,
            tournamentId: tour.id,
            tournamentName: tour.name,
            roundNumber: round.roundNumber,
            season: workingWorld.season,
            boardNumber: p.boardNumber,
            white,
            black,
            timeControl: tour.timeControl,
            strengthScale: settingsRef.current.defaultAiStrengthScale,
            performanceMode: settingsRef.current.performanceMode,
            aiThinkingTimeMs: settingsRef.current.aiThinkingTimeMs,
            safetyCapPolicy: settingsRef.current.safetyCapPolicy ?? 'exclude',
            isFinalMatch: isTrueFinalRoundName(round.name),
            seed: workingWorld.seed + workingWorld.games.length * 13 + i * 31,
          });

          workingWorld = commitCompletedGameToWorld(workingWorld, game, p.id);
          completedInBatch++;
          setWorld(workingWorld);
        }

        setWorld(workingWorld);
        soundEngine.playNotification();
        if (batchCancelRef.current) {
          showToast(
            `Batch cancelled cleanly: ${completedInBatch} completed game(s) saved.`
          );
        } else {
          showToast(
            skippedLiveCount > 0
              ? `Simulated remaining pairings; ${skippedLiveCount} active live board(s) continue broadcasting.`
              : `Completed Round ${round.roundNumber} of ${tour.name}`
          );
        }
      } finally {
        batchBusyRef.current = false;
        batchPausedRef.current = false;
        batchCancelRef.current = false;
        setSimulationPaused(false);
        setSimulationBusy(false);
        setSimulationStatusText('');
      }
    },
    [commitCompletedGameToWorld, showToast]
  );

  const simulateTournament = useCallback(
    async (tournamentId: string) => {
      if (batchBusyRef.current) return;
      batchBusyRef.current = true;
      batchPausedRef.current = false;
      batchCancelRef.current = false;
      setSimulationPaused(false);
      setSimulationBusy(true);
      let completedInBatch = 0;
      try {
        let workingWorld = reconcileLiveMatchWorldState(worldRef.current);
        for (let guard = 0; guard < 32; guard++) {
          if (batchCancelRef.current) break;
          const tour = workingWorld.tournaments.find((t) => t.id === tournamentId);
          if (!tour || tour.status !== 'In Progress') break;
          const round = tour.rounds[tour.currentRound - 1];
          if (!round) break;

          const { pendingPairings, skippedLiveCount } = collectRoundPendingPairingsForBatch(
            tour,
            workingWorld.activeLiveMatches
          );
          if (pendingPairings.length === 0) {
            if (skippedLiveCount > 0) {
              showToast('Paused batch simulation because active live boards remain in this round.');
              break;
            }
            const nextTour = advanceTournamentIfRoundComplete(
              tour,
              workingWorld.players,
              workingWorld.teams,
              workingWorld.games
            );
            workingWorld = {
              ...workingWorld,
              tournaments: workingWorld.tournaments.map((t) => (t.id === tour.id ? nextTour : t)),
            };
            if (nextTour.currentRound === tour.currentRound && nextTour.status === tour.status) break;
            continue;
          }

          for (let i = 0; i < pendingPairings.length; i++) {
            while (batchPausedRef.current && !batchCancelRef.current) {
              setSimulationStatusText(
                `Paused ${tour.name} · Round ${round.roundNumber} (${i}/${pendingPairings.length})`
              );
              await new Promise((r) => setTimeout(r, 120));
            }
            if (batchCancelRef.current) break;

            const p = pendingPairings[i];
            setSimulationStatusText(
              `${tour.name} · Round ${round.roundNumber} (${i + 1}/${pendingPairings.length})`
            );
            const white = workingWorld.players.find((pl) => pl.id === p.whiteId);
            const black = workingWorld.players.find((pl) => pl.id === p.blackId);
            if (!white || !black) continue;

            const game = await engineWorkerClient.simulateGameAsync({
              gameId: `g_${tour.id}_r${round.roundNumber}_b${p.boardNumber}_${Date.now()}_${i}`,
              tournamentId: tour.id,
              tournamentName: tour.name,
              roundNumber: round.roundNumber,
              season: workingWorld.season,
              boardNumber: p.boardNumber,
              white,
              black,
              timeControl: tour.timeControl,
              strengthScale: settingsRef.current.defaultAiStrengthScale,
              performanceMode: settingsRef.current.performanceMode,
              aiThinkingTimeMs: settingsRef.current.aiThinkingTimeMs,
              safetyCapPolicy: settingsRef.current.safetyCapPolicy ?? 'exclude',
              isFinalMatch: isTrueFinalRoundName(round.name),
              seed: workingWorld.seed + workingWorld.games.length * 17 + i * 29 + guard,
            });

            workingWorld = commitCompletedGameToWorld(workingWorld, game, p.id);
            completedInBatch++;
            setWorld(workingWorld);
          }
          setWorld(workingWorld);
        }

        if (batchCancelRef.current) {
          showToast(`Tournament simulation stopped: ${completedInBatch} game(s) preserved.`);
        } else {
          const finalTour = workingWorld.tournaments.find((t) => t.id === tournamentId);
          if (finalTour?.championId) {
            const champName = finalTour.rules.isTeamTournament
              ? workingWorld.teams.find((tm) => tm.id === finalTour.championId)?.name
              : workingWorld.players.find((pl) => pl.id === finalTour.championId)?.name;
            showToast(`${finalTour.name} Champion: ${champName ?? 'Confirmed'}`);
          }
        }
      } finally {
        batchBusyRef.current = false;
        batchPausedRef.current = false;
        batchCancelRef.current = false;
        setSimulationPaused(false);
        setSimulationBusy(false);
        setSimulationStatusText('');
      }
    },
    [commitCompletedGameToWorld, showToast]
  );

  const advanceSeason = useCallback(async () => {
    if (simulationBusy) return;
    setSimulationBusy(true);
    setSimulationStatusText('Advancing Federation Calendar & AI Coaching Cycle...');
    try {
      const cur = worldRef.current;
      const newSeason = cur.season + 1;

      // 1. Compute awards for finishing season
      const seasonAwards = computeSeasonAwards(
        cur.season,
        cur.players,
        cur.teams,
        cur.games,
        cur.tournaments
      );

      // 2. Run autonomous AI Coach cycle
      const coachCycle = applyAutonomousCoachCycle(cur.teams, cur.players, newSeason);

      // 3. Progress player ages, potential growth, career arcs
      const progressedPlayers = coachCycle.players.map((p) => progressPlayerSeason(p, newSeason));

      // 4. Generate 2 new Youth Academy prospects
      const prospects = [0, 1].map((idx) => generateYouthProspect(cur.seed + newSeason * 100, idx));
      const allPlayers = [...progressedPlayers, ...prospects];

      // 5. Induct eligible retired legends into Hall of Fame
      const hofSet = new Set(cur.hallOfFameIds);
      for (const p of allPlayers) {
        if ((p.retired || p.titles.length >= 2) && p.ratings.peakClassical >= 2680) {
          hofSet.add(p.id);
        }
      }

      // 6. Schedule next Season's flagship World Championship & Team League
      const activeSorted = allPlayers
        .filter((p) => !p.retired)
        .sort((a, b) => b.ratings.classical - a.ratings.classical);

      const newMasters = initializeTournamentSchedule(
        {
          id: `tour_s${newSeason}_masters`,
          name: `Season ${newSeason} World Masters`,
          season: newSeason,
          format: 'Round Robin',
          scope: 'World Championship',
          division: 1,
          status: 'In Progress',
          timeControl: STANDARD_TIME_CONTROLS.classical,
          rules: {
            rounds: 7,
            maxEntrants: 8,
            minRating: 0,
            maxRating: 3500,
            seedingMode: 'Rating',
            tiebreakOrder: ['Sonneborn-Berger', 'Head-to-Head', 'Wins'],
            colorBalance: true,
            allowDraws: true,
            boardsPerTeamMatch: 4,
            prizePool: 250000,
            isTeamTournament: false,
          },
          participantIds: activeSorted.slice(0, 8).map((p) => p.id),
          withdrawnIds: [],
          disqualifiedIds: [],
          rounds: [],
          currentRound: 1,
          standings: [],
          championId: null,
          runnerUpId: null,
          createdAt: Date.now(),
        },
        allPlayers,
        coachCycle.teams
      );

      const newOpen = initializeTournamentSchedule(
        {
          id: `tour_s${newSeason}_swiss_open`,
          name: `Season ${newSeason} Global Grand Swiss`,
          season: newSeason,
          format: 'Swiss',
          scope: 'Continental Championship',
          division: 1,
          status: 'In Progress',
          timeControl: STANDARD_TIME_CONTROLS.rapid,
          rules: {
            rounds: 5,
            maxEntrants: 16,
            minRating: 0,
            maxRating: 3500,
            seedingMode: 'Rating',
            tiebreakOrder: ['Buchholz', 'Sonneborn-Berger', 'Wins'],
            colorBalance: true,
            allowDraws: true,
            boardsPerTeamMatch: 4,
            prizePool: 120000,
            isTeamTournament: false,
          },
          participantIds: activeSorted.slice(0, 16).map((p) => p.id),
          withdrawnIds: [],
          disqualifiedIds: [],
          rounds: [],
          currentRound: 1,
          standings: [],
          championId: null,
          runnerUpId: null,
          createdAt: Date.now(),
        },
        allPlayers,
        coachCycle.teams
      );

      const seasonPress = {
        id: `press_s${newSeason}_open`,
        season: newSeason,
        headline: `Season ${newSeason} Begins: ${prospects.map((p) => p.name).join(' & ')} Join Circuit`,
        category: 'Academy' as const,
        body: `Clubs finalized lineups under their AI coaches as ${prospects.length} academy prospects enter the ratings pool. ${coachCycle.newsNotes.join(' ')}`,
        relatedPlayerIds: prospects.map((p) => p.id),
        relatedTeamIds: coachCycle.teams.map((t) => t.id),
        createdAt: Date.now(),
      };

      setWorld({
        ...cur,
        season: newSeason,
        calendarMonth: 1,
        players: allPlayers,
        teams: coachCycle.teams,
        tournaments: [newMasters, newOpen, ...cur.tournaments],
        awards: [...seasonAwards, ...cur.awards],
        press: [seasonPress, ...cur.press].slice(0, 60),
        hallOfFameIds: Array.from(hofSet),
      });
      setSelectedTournamentId(newMasters.id);
      soundEngine.playVictoryFanfare();
      showToast(`Welcome to Season ${newSeason}`);
    } finally {
      setSimulationBusy(false);
      setSimulationStatusText('');
    }
  }, [simulationBusy, showToast]);

  // Spectator-Only Auto-Evolve Mode
  useEffect(() => {
    if (!autoEvolve || simulationBusy) return;
    const timer = window.setInterval(() => {
      const cur = worldRef.current;
      const activeTour = cur.tournaments.find((t) => t.status === 'In Progress');
      if (activeTour) {
        void simulateRound(activeTour.id);
      } else {
        void advanceSeason();
      }
    }, 3500);
    return () => window.clearInterval(timer);
  }, [autoEvolve, simulationBusy, simulateRound, advanceSeason]);

  // Commissioner CRUD Actions
  const createPlayer = useCallback(
    (input: CreatePlayerInput): AIPlayer => {
      const created = createAIPlayerFromTemplate({
        name: input.name.trim(),
        nationality: input.nationality,
        flag: input.flag,
        age: input.age,
        initialRating: input.initialRating,
        potentialRating: input.potentialRating,
        style: input.style,
        preferredColor: input.preferredColor,
        chessIdentity: input.chessIdentity,
      });

      if (input.teamId) {
        created.contract.teamId = input.teamId;
        created.contract.role = 'Reserve';
        created.contract.seasonsRemaining = 2;
      }

      setWorld((prev) => ({
        ...prev,
        players: [created, ...prev.players],
        teams: input.teamId
          ? prev.teams.map((t) =>
              t.id === input.teamId
                ? { ...t, reserveIds: [...t.reserveIds, created.id] }
                : t
            )
          : prev.teams,
      }));
      showToast(`Created AI Player: ${created.name}`);
      return created;
    },
    [showToast]
  );

  const trainPlayer = useCallback(
    (playerId: string, focus: keyof PlayerAttributes) => {
      setWorld((prev) => {
        const player = prev.players.find((p) => p.id === playerId);
        if (!player) return prev;
        const team = prev.teams.find((t) => t.id === player.contract.teamId);
        const coachName = team?.coach.name ?? 'Federation Academy Coach';
        const updated = runTrainingSession(player, focus, coachName, prev.season, 1);
        return {
          ...prev,
          players: prev.players.map((p) => (p.id === playerId ? updated : p)),
        };
      });
      soundEngine.playNotification();
      showToast('Academy training session recorded.');
    },
    [showToast]
  );

  const retireTogglePlayer = useCallback((playerId: string) => {
    setWorld((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, retired: !p.retired } : p
      ),
    }));
  }, []);

  const createTeam = useCallback(
    (input: {
      name: string;
      shortCode: string;
      motto: string;
      philosophy: AITeam['philosophy'];
      coachName: string;
      primaryColor: string;
      secondaryColor: string;
    }): AITeam => {
      const team: AITeam = {
        id: `team_${Date.now()}`,
        name: input.name.trim(),
        shortCode: input.shortCode.trim().toUpperCase().slice(0, 4) || 'CLB',
        primaryColor: input.primaryColor,
        secondaryColor: input.secondaryColor,
        motto: input.motto.trim() || 'Honor Through Strategy',
        philosophy: input.philosophy,
        reputation: 70,
        budget: 180000,
        coach: {
          name: input.coachName.trim() || 'GM Coach',
          nationality: 'International',
          specialty: 'Tactical Preparation',
          youthBias: 50,
          transferAggression: 50,
        },
        captainId: null,
        mainLineupIds: [],
        reserveIds: [],
        rivalTeamIds: [],
        championships: 0,
        division: 1,
        createdAt: Date.now(),
      };
      setWorld((prev) => ({ ...prev, teams: [team, ...prev.teams] }));
      showToast(`Created Team: ${team.name}`);
      return team;
    },
    [showToast]
  );

  const transferPlayerToTeam = useCallback(
    (playerId: string, targetTeamId: string | null): { ok: boolean; error?: string } => {
      const cur = worldRef.current;
      const player = cur.players.find((p) => p.id === playerId);
      if (!player) return { ok: false, error: 'Player not found.' };
      const oldTeamId = player.contract.teamId;

      if (targetTeamId && oldTeamId !== targetTeamId) {
        const destTeam = cur.teams.find((t) => t.id === targetTeamId);
        if (!destTeam) return { ok: false, error: 'Destination club not found.' };
        const signingFee = computeTransferSigningFee(player);
        if (destTeam.budget < signingFee) {
          const msg = `${destTeam.shortCode} budget ($${(destTeam.budget / 1000).toFixed(0)}k) cannot cover $${(signingFee / 1000).toFixed(0)}k signing fee for ${player.name}.`;
          showToast(msg);
          return { ok: false, error: msg };
        }
      }

      const signingFee = targetTeamId && oldTeamId !== targetTeamId ? computeTransferSigningFee(player) : 0;

      setWorld((prev) => {
        const pCur = prev.players.find((p) => p.id === playerId);
        if (!pCur) return prev;
        let assignedRole: AIPlayer['contract']['role'] = 'Free Agent';

        const nextTeams = prev.teams.map((t) => {
          let nextMain = t.mainLineupIds.filter((id) => id !== playerId);
          let nextRes = t.reserveIds.filter((id) => id !== playerId);
          let nextCap = t.captainId === playerId ? nextMain[0] ?? null : t.captainId;
          let nextBudget = t.budget;

          if (t.id === targetTeamId) {
            if (oldTeamId !== targetTeamId) {
              nextBudget = Math.max(0, t.budget - signingFee);
            }
            if (nextMain.length < 4) {
              nextMain = [...nextMain, playerId];
              assignedRole = nextCap ? 'Main Lineup' : 'Captain';
            } else {
              nextRes = [...nextRes, playerId];
              assignedRole = 'Reserve';
            }
            if (!nextCap) {
              nextCap = playerId;
              assignedRole = 'Captain';
            }
          }

          return {
            ...t,
            budget: nextBudget,
            mainLineupIds: nextMain,
            reserveIds: nextRes,
            captainId: nextCap,
          };
        });

        const nextPlayers = prev.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                contract: {
                  ...p.contract,
                  teamId: targetTeamId,
                  role: targetTeamId ? assignedRole : ('Free Agent' as const),
                  seasonsRemaining: targetTeamId ? 3 : 0,
                  salary: targetTeamId ? signingFee || p.contract.salary : p.contract.salary,
                  loyalty: targetTeamId ? Math.max(55, p.contract.loyalty) : p.contract.loyalty,
                },
              }
            : p
        );

        const targetName = nextTeams.find((t) => t.id === targetTeamId)?.name ?? 'Free Agency';
        const pressItem =
          oldTeamId !== targetTeamId
            ? [
                {
                  id: `press_tr_${Date.now()}`,
                  season: prev.season,
                  headline: `${player.name} Moves to ${targetName}`,
                  category: 'Transfer' as const,
                  body: targetTeamId
                    ? `Commissioner approved the $${(signingFee / 1000).toFixed(0)}k transfer of ${player.name} (${player.ratings.classical} Elo) to ${targetName}.`
                    : `${player.name} was released into Free Agency.`,
                  relatedPlayerIds: [playerId],
                  relatedTeamIds: targetTeamId ? [targetTeamId] : [],
                  createdAt: Date.now(),
                },
              ]
            : [];

        return {
          ...prev,
          teams: nextTeams,
          players: nextPlayers,
          press: [...pressItem, ...prev.press].slice(0, 60),
        };
      });
      showToast(targetTeamId ? 'Player transfer completed.' : 'Player released to Free Agency.');
      return { ok: true };
    },
    [showToast]
  );

  const reorderTeamBoard = useCallback(
    (teamId: string, playerId: string, direction: 'up' | 'down') => {
      setWorld((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId ? reorderTeamBoardOrder(t, playerId, direction) : t
        ),
        completedObjectives: Array.from(
          new Set([...(prev.completedObjectives ?? []), 'team_lineup_season'])
        ),
      }));
    },
    []
  );

  const swapTeamReserve = useCallback(
    (teamId: string, playerId: string, toMain: boolean): { ok: boolean; error?: string } => {
      const cur = worldRef.current;
      const team = cur.teams.find((t) => t.id === teamId);
      if (!team) return { ok: false, error: 'Team not found.' };
      const check = movePlayerBetweenLineupAndReserve(team, cur.players, playerId, toMain);
      if (check.error) {
        showToast(check.error);
        return { ok: false, error: check.error };
      }
      setWorld((prev) => {
        const tCur = prev.teams.find((t) => t.id === teamId);
        if (!tCur) return prev;
        const res = movePlayerBetweenLineupAndReserve(tCur, prev.players, playerId, toMain);
        if (res.error) return prev;
        return {
          ...prev,
          teams: prev.teams.map((t) => (t.id === teamId ? res.team : t)),
          players: res.players,
          completedObjectives: Array.from(
            new Set([...(prev.completedObjectives ?? []), 'team_lineup_season'])
          ),
        };
      });
      showToast(toMain ? 'Promoted player to active match lineup.' : 'Moved player to reserve bench.');
      return { ok: true };
    },
    [showToast]
  );

  const setTeamCaptain = useCallback(
    (teamId: string, playerId: string) => {
      setWorld((prev) => {
        const team = prev.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        const res = assignTeamCaptain(team, prev.players, playerId);
        return {
          ...prev,
          teams: prev.teams.map((t) => (t.id === teamId ? res.team : t)),
          players: res.players,
          completedObjectives: Array.from(
            new Set([...(prev.completedObjectives ?? []), 'team_lineup_season'])
          ),
        };
      });
      showToast('Club captain assigned (+5 chemistry morale).');
    },
    [showToast]
  );

  const runCoachOptimization = useCallback(
    (teamId: string) => {
      setWorld((prev) => {
        const team = prev.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        const report = evaluateTeamByCoach(team, prev.players);
        return {
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId
              ? {
                  ...t,
                  mainLineupIds: report.recommendedLineupIds,
                  reserveIds: report.recommendedReserveIds,
                }
              : t
          ),
          players: prev.players.map((p) => {
            if (p.contract.teamId !== teamId) return p;
            const role: AIPlayer['contract']['role'] =
              team.captainId === p.id
                ? 'Captain'
                : report.recommendedLineupIds.includes(p.id)
                ? 'Main Lineup'
                : 'Reserve';
            return { ...p, contract: { ...p.contract, role } };
          }),
        };
      });
      showToast('AI Coach optimized board order and main lineup.');
    },
    [showToast]
  );

  const createTournament = useCallback(
    (input: CreateTournamentInput): Tournament => {
      const tc: TimeControlConfig =
        STANDARD_TIME_CONTROLS[input.timeControlKey] ?? STANDARD_TIME_CONTROLS.classical;
      const base: Tournament = {
        id: `tour_${Date.now()}`,
        name: input.name.trim(),
        season: worldRef.current.season,
        format: input.format,
        scope: input.scope,
        division: 1,
        status: 'Scheduled',
        timeControl: tc,
        rules: {
          rounds: input.rounds,
          maxEntrants: input.participantIds.length,
          minRating: input.minRating,
          maxRating: input.maxRating,
          seedingMode: input.seedingMode ?? 'Rating',
          tiebreakOrder:
            input.tiebreakOrder && input.tiebreakOrder.length > 0
              ? input.tiebreakOrder
              : ['Buchholz', 'Sonneborn-Berger', 'Head-to-Head', 'Wins'],
          colorBalance: input.colorBalance ?? true,
          allowDraws: input.allowDraws ?? true,
          boardsPerTeamMatch: input.boardsPerTeamMatch,
          multiStageQualifiersPerGroup: input.multiStageQualifiersPerGroup,
          prizePool: input.prizePool,
          isTeamTournament: input.isTeamTournament,
        },
        participantIds: input.participantIds,
        withdrawnIds: [],
        disqualifiedIds: [],
        rounds: [],
        currentRound: 1,
        standings: [],
        championId: null,
        runnerUpId: null,
        createdAt: Date.now(),
      };

      const initialized = initializeTournamentSchedule(
        base,
        worldRef.current.players,
        worldRef.current.teams
      );

      setWorld((prev) => ({
        ...prev,
        tournaments: [initialized, ...prev.tournaments],
        completedObjectives: Array.from(
          new Set([...(prev.completedObjectives ?? []), 'curate_tournament'])
        ),
      }));
      setSelectedTournamentId(initialized.id);
      showToast(`Created Tournament: ${initialized.name}`);
      return initialized;
    },
    [showToast]
  );

  const archiveTournament = useCallback((tournamentId: string) => {
    setWorld((prev) => ({
      ...prev,
      tournaments: prev.tournaments.map((t) =>
        t.id === tournamentId ? { ...t, status: 'Archived' } : t
      ),
    }));
  }, []);

  const deleteTournament = useCallback((tournamentId: string) => {
    setWorld((prev) => ({
      ...prev,
      tournaments: prev.tournaments.filter((t) => t.id !== tournamentId),
    }));
  }, []);

  const withdrawParticipant = useCallback(
    (tournamentId: string, participantId: string, mode: 'withdraw' | 'disqualify' = 'withdraw') => {
      setWorld((prev) => {
        const cancelledIds = new Set<string>();
        const nextTournaments = prev.tournaments.map((t) => {
          if (t.id !== tournamentId) return t;
          const res = applyWithdrawalOrDisqualification(
            t,
            participantId,
            mode,
            prev.players,
            prev.teams,
            prev.games
          );
          for (const cid of res.cancelledPairingIds) cancelledIds.add(cid);
          return res.tournament;
        });
        return {
          ...prev,
          tournaments: nextTournaments,
          activeLiveMatches: prev.activeLiveMatches.filter((m) => !cancelledIds.has(m.pairingId)),
        };
      });
      showToast(
        mode === 'disqualify'
          ? 'Participant disqualified; remaining pairings awarded by forfeit.'
          : 'Participant withdrawn; remaining pairings settled by walkover.'
      );
    },
    [showToast]
  );

  const importPgnGame = useCallback(
    (
      pgnText: string,
      options?: {
        whitePlayerId?: string | 'external';
        blackPlayerId?: string | 'external';
        includeInOfficialStats?: boolean;
      }
    ): { ok: boolean; error?: string } => {
      const parsed = parseImportedPgn(pgnText);
      if (!parsed.valid) {
        return { ok: false, error: parsed.error ?? 'Could not parse PGN.' };
      }

      const cur = worldRef.current;
      const stamp = Date.now();
      const rawWName = parsed.headers.White?.trim() || 'Unknown White';
      const rawBName = parsed.headers.Black?.trim() || 'Unknown Black';

      const resolvePlayer = (
        explicitId: string | 'external' | undefined,
        headerName: string,
        side: 'w' | 'b'
      ) => {
        if (explicitId === 'external') {
          return {
            id: `ext_${side}_${stamp}_${Math.random().toString(36).slice(2, 6)}`,
            name: headerName,
            teamId: null as string | null,
            rating: (side === 'w' ? parsed.whiteElo : parsed.blackElo) ?? 1500,
            isExternal: true,
          };
        }
        const matched = explicitId
          ? cur.players.find((p) => p.id === explicitId)
          : cur.players.find((p) => p.name.toLowerCase() === headerName.toLowerCase());
        if (matched) {
          return {
            id: matched.id,
            name: matched.name,
            teamId: matched.contract.teamId,
            rating: (side === 'w' ? parsed.whiteElo : parsed.blackElo) ?? matched.ratings.classical,
            isExternal: false,
          };
        }
        return {
          id: `ext_${side}_${stamp}_${Math.random().toString(36).slice(2, 6)}`,
          name: headerName,
          teamId: null as string | null,
          rating: (side === 'w' ? parsed.whiteElo : parsed.blackElo) ?? 1500,
          isExternal: true,
        };
      };

      const wResolved = resolvePlayer(options?.whitePlayerId, rawWName, 'w');
      const bResolved = resolvePlayer(options?.blackPlayerId, rawBName, 'b');

      const tcSpec = parsed.timeControlSpec;
      const category = !tcSpec
        ? 'Classical'
        : tcSpec.initialSeconds <= 180
        ? 'Bullet'
        : tcSpec.initialSeconds <= 600
        ? 'Blitz'
        : tcSpec.initialSeconds <= 1800
        ? 'Rapid'
        : 'Classical';
      const initialClockMs = (tcSpec?.initialSeconds ?? 5400) * 1000;
      const timeControl: TimeControlConfig = tcSpec
        ? {
            category,
            initialSeconds: tcSpec.initialSeconds,
            incrementSeconds: tcSpec.incrementSeconds,
            label: tcSpec.label,
          }
        : STANDARD_TIME_CONTROLS.classical;

      const c = new Chess(parsed.initialFen);
      const moves: MoveEntry[] = [];
      let lastWClock = initialClockMs;
      let lastBClock = initialClockMs;
      for (let i = 0; i < parsed.sanMoves.length; i++) {
        const mv = c.move(parsed.sanMoves[i]);
        const parsedClk = parsed.moveClocksMs[i];
        if (parsedClk !== null && parsedClk !== undefined) {
          if (i % 2 === 0) lastWClock = parsedClk;
          else lastBClock = parsedClk;
        }
        moves.push({
          ply: i + 1,
          san: mv.san,
          uci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
          fenAfter: c.fen(),
          evalCp: 0,
          whiteClockMs: lastWClock,
          blackClockMs: lastBClock,
          thinkTimeMs: 0,
        });
      }

      const opening = parsed.isCustomFen
        ? {
            eco: parsed.headers.ECO || 'A00',
            name: parsed.headers.Opening || 'Custom Position (FEN)',
          }
        : parsed.headers.Opening
        ? {
            eco: parsed.headers.ECO || classifyOpening(parsed.sanMoves).eco,
            name: parsed.headers.Opening,
          }
        : classifyOpening(parsed.sanMoves);

      const canCountOfficial =
        Boolean(options?.includeInOfficialStats) &&
        !wResolved.isExternal &&
        !bResolved.isExternal &&
        parsed.result !== '*';

      const record: GameRecord = {
        id: `g_imp_${stamp}`,
        tournamentId: 'imported_archive',
        tournamentName: parsed.headers.Event?.trim() || 'Imported Archive Game',
        roundNumber: Number.parseInt(parsed.headers.Round ?? '1', 10) || 1,
        season: cur.season,
        boardNumber: 1,
        whiteId: wResolved.id,
        blackId: bResolved.id,
        whiteName: wResolved.name,
        blackName: bResolved.name,
        whiteTeamId: wResolved.teamId,
        blackTeamId: bResolved.teamId,
        whiteRatingBefore: wResolved.rating,
        blackRatingBefore: bResolved.rating,
        whiteRatingDelta: 0,
        blackRatingDelta: 0,
        result: parsed.result,
        termination: parsed.termination,
        timeControl,
        eco: opening.eco,
        openingName: opening.name,
        moves,
        pgn: pgnText,
        initialFen: parsed.initialFen,
        finalFen: parsed.finalFen,
        plyCount: moves.length,
        durationSeconds: 0,
        playedAt: stamp,
        isImported: true,
        excludedFromOfficialStats: !canCountOfficial,
        metadataUnknown: {
          season: true,
          elo: parsed.whiteElo === null || parsed.blackElo === null,
          timeControl: !tcSpec,
          duration: true,
          date: !parsed.headers.Date || parsed.headers.Date.includes('?'),
        },
      };

      setWorld((prev) => ({
        ...prev,
        games: [record, ...prev.games],
      }));
      setSelectedGameId(record.id);
      showToast(`Imported PGN: ${wResolved.name} vs ${bResolved.name}`);
      return { ok: true };
    },
    [showToast]
  );

  const addYouthProspects = useCallback(
    (count = 3) => {
      setWorld((prev) => {
        const batch = Array.from({ length: count }, (_, idx) =>
          generateYouthProspect(Date.now() + idx * 71, idx)
        );
        return { ...prev, players: [...batch, ...prev.players] };
      });
      showToast(`Scouted ${count} new youth academy prospects.`);
    },
    [showToast]
  );

  const addChessLegends = useCallback(() => {
    setWorld((prev) => {
      const legends = generateChessLegendArchetypes().filter(
        (l) => !prev.players.some((ex) => ex.id === l.id)
      );
      if (legends.length === 0) return prev;
      return { ...prev, players: [...legends, ...prev.players] };
    });
    showToast('Fictional Chess Legends added to the active pool.');
  }, [showToast]);

  const inductHallOfFame = useCallback(
    (playerId: string) => {
      setWorld((prev) => ({
        ...prev,
        hallOfFameIds: Array.from(new Set([...prev.hallOfFameIds, playerId])),
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, hallOfFameInducted: true } : p
        ),
      }));
      showToast('Player inducted into the Chess Hall of Fame.');
    },
    [showToast]
  );

  // Save World Slots
  const switchWorldSlot = useCallback(async (id: string) => {
    const rawLoaded = await loadWorldById(id);
    if (rawLoaded) {
      const loaded = reconcileLiveMatchWorldState(rawLoaded);
      const hasPausedOnly =
        loaded.activeLiveMatches.length > 0 &&
        loaded.activeLiveMatches.every((m) => m.status === 'Paused');
      setLivePausedState(hasPausedOnly);
      livePausedRef.current = hasPausedOnly;
      setWorld(loaded);
      setSelectedTournamentId(loaded.tournaments[0]?.id ?? null);
      setSelectedPlayerId(loaded.players[0]?.id ?? null);
      setSelectedTeamId(loaded.teams[0]?.id ?? null);
      showToast(`Loaded Universe: ${loaded.name}`);
    }
  }, [showToast]);

  const createNewWorld = useCallback(async (name: string) => {
    const fresh = createDefaultUniverse(name.trim() || 'New Chess Universe', Date.now());
    const saveRes = await saveWorld(fresh);
    setLastSaveStatus(saveRes);
    const slots = await listSaveSlots();
    setSaveSlots(slots);
    setLivePausedState(false);
    livePausedRef.current = false;
    setWorld(fresh);
    setSelectedTournamentId(fresh.tournaments[0]?.id ?? null);
    setSelectedPlayerId(fresh.players[0]?.id ?? null);
    setSelectedTeamId(fresh.teams[0]?.id ?? null);
    showToast(saveRes.ok ? `Created Universe: ${fresh.name}` : saveRes.error ?? 'Save failed.');
  }, [showToast]);

  const createCustomWorld = useCallback(
    async (input: CreateCustomWorldInput) => {
      const seedVal =
        typeof input.seed === 'number' && Number.isFinite(input.seed) && input.seed > 0
          ? Math.floor(input.seed)
          : Date.now();
      const fresh = createDefaultUniverse(input.name.trim() || 'Custom Chess Universe', seedVal);
      if (input.ratingSystem || input.spectatorOnlyMode !== undefined) {
        updateSettings({
          ...(input.ratingSystem ? { ratingSystem: input.ratingSystem } : {}),
          ...(input.spectatorOnlyMode !== undefined
            ? { spectatorOnlyMode: input.spectatorOnlyMode }
            : {}),
        });
      }
      const saveRes = await saveWorld(fresh);
      setLastSaveStatus(saveRes);
      const slots = await listSaveSlots();
      setSaveSlots(slots);
      setLivePausedState(false);
      livePausedRef.current = false;
      setWorld(fresh);
      setSelectedTournamentId(fresh.tournaments[0]?.id ?? null);
      setSelectedPlayerId(fresh.players[0]?.id ?? null);
      setSelectedTeamId(fresh.teams[0]?.id ?? null);
      showToast(saveRes.ok ? `Launched Custom Universe: ${fresh.name}` : saveRes.error ?? 'Save failed.');
    },
    [showToast, updateSettings]
  );

  const deleteWorldSlot = useCallback(async (id: string) => {
    await deleteWorldById(id);
    const slots = await listSaveSlots();
    setSaveSlots(slots);
    showToast('Deleted save slot.');
  }, [showToast]);

  const exportWorldJson = useCallback(() => exportWorldToJson(worldRef.current), []);

  const importWorldJson = useCallback(
    async (jsonText: string) => {
      const check = importWorldFromJson(jsonText);
      if (!check.valid || !check.world) {
        return { ok: false, error: check.error };
      }
      const repaired = reconcileLiveMatchWorldState(check.world);
      const saveRes = await saveWorld(repaired);
      setLastSaveStatus(saveRes);
      const slots = await listSaveSlots();
      setSaveSlots(slots);
      setWorld(repaired);
      showToast(saveRes.ok ? `Imported Universe: ${repaired.name}` : saveRes.error ?? 'Save failed.');
      return { ok: true };
    },
    [showToast]
  );

  const resetCurrentWorld = useCallback(async () => {
    const fresh = createDefaultUniverse(worldRef.current.name, Date.now());
    fresh.id = worldRef.current.id;
    const saveRes = await saveWorld(fresh);
    setLastSaveStatus(saveRes);
    setLivePausedState(false);
    livePausedRef.current = false;
    setWorld(fresh);
    setSelectedTournamentId(fresh.tournaments[0]?.id ?? null);
    showToast(saveRes.ok ? 'Universe reset to Season 1.' : saveRes.error ?? 'Save failed.');
  }, [showToast]);

  const value = useMemo<UniverseContextValue>(
    () => ({
      ready,
      world,
      settings,
      saveSlots,
      activeSection,
      setActiveSection,
      selectedPlayerId,
      setSelectedPlayerId,
      selectedTeamId,
      setSelectedTeamId,
      selectedTournamentId,
      setSelectedTournamentId,
      selectedGameId,
      setSelectedGameId,
      simulationBusy,
      simulationPaused,
      simulationStatusText,
      togglePauseBatchSimulation,
      cancelBatchSimulation,
      livePaused,
      setLivePaused,
      dismissLiveMatch,
      autoEvolve,
      setAutoEvolve,
      toastMessage,
      showToast,
      lastSaveStatus,
      updateSettings,
      togglePinnedRivalry,
      completeObjective,
      dismissObjectives,
      switchWorldSlot,
      createNewWorld,
      createCustomWorld,
      deleteWorldSlot,
      exportWorldJson,
      importWorldJson,
      resetCurrentWorld,
      startLiveRoundMatches,
      startSingleLivePairing,
      simulateRound,
      simulateTournament,
      advanceSeason,
      createPlayer,
      trainPlayer,
      retireTogglePlayer,
      createTeam,
      transferPlayerToTeam,
      reorderTeamBoard,
      swapTeamReserve,
      setTeamCaptain,
      runCoachOptimization,
      createTournament,
      archiveTournament,
      deleteTournament,
      withdrawParticipant,
      importPgnGame,
      addYouthProspects,
      addChessLegends,
      inductHallOfFame,
    }),
    [
      ready,
      world,
      settings,
      saveSlots,
      activeSection,
      selectedPlayerId,
      selectedTeamId,
      selectedTournamentId,
      selectedGameId,
      simulationBusy,
      simulationPaused,
      simulationStatusText,
      togglePauseBatchSimulation,
      cancelBatchSimulation,
      livePaused,
      setLivePaused,
      dismissLiveMatch,
      autoEvolve,
      toastMessage,
      showToast,
      lastSaveStatus,
      updateSettings,
      togglePinnedRivalry,
      completeObjective,
      dismissObjectives,
      switchWorldSlot,
      createNewWorld,
      createCustomWorld,
      deleteWorldSlot,
      exportWorldJson,
      importWorldJson,
      resetCurrentWorld,
      startLiveRoundMatches,
      startSingleLivePairing,
      simulateRound,
      simulateTournament,
      advanceSeason,
      createPlayer,
      trainPlayer,
      retireTogglePlayer,
      createTeam,
      transferPlayerToTeam,
      reorderTeamBoard,
      swapTeamReserve,
      setTeamCaptain,
      runCoachOptimization,
      createTournament,
      archiveTournament,
      deleteTournament,
      withdrawParticipant,
      importPgnGame,
      addYouthProspects,
      addChessLegends,
      inductHallOfFame,
    ]
  );

  return <UniverseContext.Provider value={value}>{children}</UniverseContext.Provider>;
};

export function useUniverse(): UniverseContextValue {
  const ctx = useContext(UniverseContext);
  if (!ctx) throw new Error('useUniverse must be used inside UniverseProvider');
  return ctx;
}
