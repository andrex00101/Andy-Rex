export type StrengthLevel =
  | 'Beginner'
  | 'Developing'
  | 'Club'
  | 'Intermediate'
  | 'Advanced'
  | 'Expert'
  | 'Master'
  | 'Grandmaster'
  | 'Elite'
  | 'Super Elite';

export type PlayingStyle =
  | 'Aggressive Attacker'
  | 'Positional Strategist'
  | 'Tactical Specialist'
  | 'Defensive Specialist'
  | 'Counterattack Expert'
  | 'Endgame Specialist'
  | 'Opening Theorist'
  | 'Unpredictable Creative'
  | 'Solid Universal'
  | 'High-Risk High-Reward'
  | 'Rapid & Blitz Specialist';

export type TimeControlCategory = 'Classical' | 'Rapid' | 'Blitz' | 'Bullet';

export type CareerArcStage =
  | 'Prospect'
  | 'Breakthrough'
  | 'Rising Star'
  | 'Prime'
  | 'Dominant Champion'
  | 'Plateau'
  | 'Veteran'
  | 'Semi-Retired'
  | 'Retired';

export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';

export type TerminationReason =
  | 'Checkmate'
  | 'Time Forfeit'
  | 'Stalemate'
  | 'Threefold Repetition'
  | 'Insufficient Material'
  | 'Fifty-Move Rule'
  | 'Seventy-Five-Move Rule'
  | 'Dead Position Draw'
  | 'System Safety Limit'
  | 'Resignation'
  | 'Draw Agreement'
  | 'Forfeit'
  | 'Unknown';

export interface PlayerAttributes {
  tactical: number; // 1-99
  positional: number; // 1-99
  endgame: number; // 1-99
  openingPrep: number; // 1-99
  timeManagement: number; // 1-99
  riskTolerance: number; // 1-99
  aggression: number; // 1-99
  defensiveDiscipline: number; // 1-99
  consistency: number; // 1-99
  resilience: number; // 1-99
}

export interface RatingSnapshot {
  season: number;
  rating: number;
  category: TimeControlCategory;
  gameId: string;
  delta: number;
  timestamp: number;
  reason?: 'Match' | 'Training' | 'Season Drift' | 'Adjustment';
}

export interface PlayerRatings {
  classical: number;
  rapid: number;
  blitz: number;
  bullet: number;
  peakClassical: number;
  peakRapid: number;
  peakBlitz: number;
  rd: number; // Glicko-2 rating deviation
  volatility: number; // Glicko-2 volatility
  history: RatingSnapshot[];
}

export interface OpponentMemory {
  opponentId: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  lastEncounterSeason: number;
  observedOpeningsWhite: Record<string, number>; // ECO -> count
  observedOpeningsBlack: Record<string, number>; // ECO -> count
  preparedCounterLine?: string; // ECO code prepared specifically against this rival
  prepLevel: number; // 0-100
  tacticalVulnerabilityNote: string;
  adaptationNotes: string[];
}

export interface TrainingRecord {
  id: string;
  season: number;
  focus: keyof PlayerAttributes;
  coachName: string;
  gain: number;
  notes: string;
  timestamp: number;
}

export interface DevelopmentProfile {
  potentialRating: number;
  arcStage: CareerArcStage;
  form: number; // -20 to +20 short-term form
  experienceGames: number;
  trainingFocus: keyof PlayerAttributes;
  identifiedWeaknesses: string[];
  recommendedTraining: string;
  trainingHistory: TrainingRecord[];
}

export interface PlayerContract {
  teamId: string | null;
  role: 'Captain' | 'Main Lineup' | 'Reserve' | 'Academy Prospect' | 'Free Agent';
  seasonsRemaining: number;
  loyalty: number; // 0-100
  salary: number;
}

export interface AIPlayer {
  id: string;
  name: string;
  nationality: string;
  flag: string;
  age: number;
  chessIdentity: string;
  isLegend?: boolean;
  strengthLevel: StrengthLevel;
  style: PlayingStyle;
  preferredColor: 'White' | 'Black' | 'Balanced';
  preferredOpenings: string[]; // ECO codes
  attributes: PlayerAttributes;
  ratings: PlayerRatings;
  development: DevelopmentProfile;
  memories: Record<string, OpponentMemory>;
  contract: PlayerContract;
  chemistry: Record<string, number>; // teammateId -> 0..100
  titles: string[];
  prizeMoney: number;
  reputation: number; // 0-100
  retired: boolean;
  hallOfFameInducted?: boolean;
  avatarSeed: number;
  createdAt: number;
}

export type TeamPhilosophy =
  | 'Youth Prospects'
  | 'Elite Galacticos'
  | 'Positional School'
  | 'Tactical Firepower'
  | 'Homegrown Talent'
  | 'Balanced';

export interface AICoach {
  name: string;
  nationality: string;
  specialty: 'Opening Theory' | 'Endgame Mastery' | 'Tactical Preparation' | 'Youth Academy' | 'Match Psychology';
  youthBias: number; // 0-100
  transferAggression: number; // 0-100
}

export interface AITeam {
  id: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor: string;
  motto: string;
  philosophy: TeamPhilosophy;
  reputation: number;
  budget: number;
  coach: AICoach;
  captainId: string | null;
  mainLineupIds: string[];
  reserveIds: string[];
  rivalTeamIds: string[];
  championships: number;
  division: number; // 1 = Premier, 2 = Division II, 3 = Challengers
  createdAt: number;
}

export type TournamentFormat =
  | 'Round Robin'
  | 'Double Round Robin'
  | 'Swiss'
  | 'Single Elimination'
  | 'Double Elimination'
  | 'League Championship'
  | 'Knockout Cup'
  | 'Team Championship'
  | 'Invitational'
  | 'Grand Prix'
  | 'Multi-Stage'
  | 'Custom';

export type TournamentScope =
  | 'World Championship'
  | 'Continental Championship'
  | 'National Championship'
  | 'Regional Open'
  | 'Club League'
  | 'Invitational Elite';

export type TiebreakCriterion =
  | 'Buchholz'
  | 'Sonneborn-Berger'
  | 'Head-to-Head'
  | 'Wins'
  | 'Black Games'
  | 'Rating Performance';

export interface TimeControlConfig {
  category: TimeControlCategory;
  initialSeconds: number;
  incrementSeconds: number;
  label: string;
}

export interface TournamentPairing {
  id: string;
  roundNumber: number;
  boardNumber: number;
  whiteId: string; // player ID, or 'BYE'
  blackId: string; // player ID, or 'BYE'
  whiteTeamId?: string | null;
  blackTeamId?: string | null;
  teamMatchId?: string;
  bracketSide?: 'Winners' | 'Losers' | 'Grand Final';
  bracketSlot?: number;
  status: 'Pending' | 'Live' | 'Completed';
  gameId?: string;
  result?: GameResult;
  byeWinnerId?: string;
  forfeitWinnerId?: string;
  isSystemSafetyCapped?: boolean;
}

export interface TournamentRound {
  roundNumber: number;
  name: string;
  pairings: TournamentPairing[];
  completed: boolean;
}

export interface TournamentStandingRow {
  participantId: string; // playerId or teamId for Team Championship
  rank: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number; // match points for teams or game points for players
  boardPoints?: number; // for team championships
  buchholz: number;
  sonnebornBerger: number;
  headToHeadScore: number;
  performanceRating: number;
  whiteGames: number;
  blackGames: number;
  withdrawn?: boolean;
  disqualified?: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  season: number;
  format: TournamentFormat;
  scope: TournamentScope;
  division?: number;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Archived';
  timeControl: TimeControlConfig;
  rules: {
    rounds: number;
    maxEntrants: number;
    minRating: number;
    maxRating: number;
    seedingMode: 'Rating' | 'Random' | 'Season Points';
    tiebreakOrder: TiebreakCriterion[];
    colorBalance: boolean;
    allowDraws: boolean;
    boardsPerTeamMatch: number;
    prizePool: number;
    isTeamTournament: boolean;
    multiStageGroupCount?: number;
    multiStageQualifiersPerGroup?: number;
  };
  participantIds: string[]; // playerIds or teamIds
  withdrawnIds: string[];
  disqualifiedIds: string[];
  rounds: TournamentRound[];
  currentRound: number;
  standings: TournamentStandingRow[];
  championId: string | null;
  runnerUpId: string | null;
  stage?: 'Group Stage' | 'Knockout Stage' | 'Main';
  createdAt: number;
  completedAt?: number;
}

export interface MoveEntry {
  ply: number;
  san: string;
  uci: string;
  fenAfter: string;
  evalCp: number; // from white perspective in centipawns
  whiteClockMs: number;
  blackClockMs: number;
  thinkTimeMs: number;
  commentary?: string;
  isBook?: boolean;
  isBlunder?: boolean;
}

export interface GameRecord {
  id: string;
  tournamentId: string;
  tournamentName: string;
  roundNumber: number;
  season: number;
  boardNumber: number;
  whiteId: string;
  blackId: string;
  whiteName?: string;
  blackName?: string;
  whiteTeamId: string | null;
  blackTeamId: string | null;
  whiteRatingBefore: number;
  blackRatingBefore: number;
  whiteRatingDelta: number;
  blackRatingDelta: number;
  result: GameResult;
  termination: TerminationReason;
  timeControl: TimeControlConfig;
  eco: string;
  openingName: string;
  moves: MoveEntry[];
  pgn: string;
  initialFen: string;
  finalFen: string;
  plyCount: number;
  durationSeconds: number;
  playedAt: number;
  isFinalMatch?: boolean;
  isNotableUpset?: boolean;
  isSystemSafetyCapped?: boolean;
  adjudicatedFromSafetyCap?: boolean;
  excludedFromOfficialStats?: boolean;
  isForfeit?: boolean;
  isImported?: boolean;
  metadataUnknown?: {
    season?: boolean;
    elo?: boolean;
    timeControl?: boolean;
    duration?: boolean;
    date?: boolean;
  };
}

export interface LiveMatchState {
  pairingId: string;
  tournamentId: string;
  tournamentName: string;
  roundNumber: number;
  boardNumber: number;
  whiteId: string;
  blackId: string;
  whiteTeamId: string | null;
  blackTeamId: string | null;
  timeControl: TimeControlConfig;
  fen: string;
  moves: MoveEntry[];
  whiteClockMs: number;
  blackClockMs: number;
  evalCp: number;
  openingEco: string;
  openingName: string;
  status: 'Active' | 'Paused' | 'Finished';
  thinkingSide: 'w' | 'b' | null;
  thinkingNote: string;
  result?: GameResult;
  termination?: TerminationReason;
  gameId?: string;
}

export interface DerivedCareerStats {
  playerId: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  whiteGames: number;
  whiteWins: number;
  whiteDraws: number;
  whiteLosses: number;
  blackGames: number;
  blackWins: number;
  blackDraws: number;
  blackLosses: number;
  byTimeControl: Record<TimeControlCategory, { games: number; wins: number; draws: number; losses: number }>;
  vsStronger: { games: number; wins: number; draws: number; losses: number };
  vsWeaker: { games: number; wins: number; draws: number; losses: number };
  openingStats: Array<{ eco: string; name: string; games: number; wins: number; draws: number; losses: number }>;
  currentStreak: { type: 'W' | 'L' | 'D' | 'None'; count: number };
  longestWinStreak: number;
  longestUnbeatenStreak: number;
  bestVictory: { gameId: string; opponentId: string; opponentRating: number; tournamentName: string; season: number } | null;
  worstDefeat: { gameId: string; opponentId: string; opponentRating: number; tournamentName: string; season: number } | null;
  tournamentAppearances: number;
  championships: number;
  runnerUps: number;
  averageGameLength: number;
  endgameWins: number;
  endgameGames: number;
}

export interface RivalryRecord {
  id: string;
  playerAId: string;
  playerBId: string;
  totalGames: number;
  winsA: number;
  winsB: number;
  draws: number;
  whiteWinsA: number;
  blackWinsA: number;
  tournamentMeetings: number;
  finalMeetings: number;
  longestStreakA: number;
  longestStreakB: number;
  currentStreakPlayerId: string | null;
  currentStreakCount: number;
  avgPly: number;
  avgRatingDiff: number;
  intensityScore: number; // 0-100 derived strictly from match history
  latestGameId: string;
  closestGameId: string | null;
  importantVictoryGameId: string | null;
  narrative: string;
  timeline: Array<{
    gameId: string;
    season: number;
    tournamentName: string;
    roundNumber: number;
    winnerId: string | 'Draw';
    summary: string;
  }>;
}

export interface PressArticle {
  id: string;
  season: number;
  headline: string;
  category: 'Tournament' | 'Rivalry' | 'Upset' | 'Milestone' | 'Transfer' | 'Academy';
  body: string;
  relatedPlayerIds: string[];
  relatedTeamIds: string[];
  relatedGameId?: string;
  createdAt: number;
}

export interface AwardRecord {
  id: string;
  season: number;
  title: string;
  winnerId: string;
  winnerType: 'Player' | 'Team';
  statSummary: string;
}

export interface TacticalChallenge {
  id: string;
  sourceGameId: string;
  fen: string;
  sideToMove: 'w' | 'b';
  bestMoveSan: string;
  blunderMoveSan: string;
  evalSwingCp: number;
  whiteName: string;
  blackName: string;
  tournamentName: string;
  season: number;
}

export type BoardThemeId =
  | 'classic-wood'
  | 'walnut'
  | 'tournament-green'
  | 'marble'
  | 'slate'
  | 'minimal-modern'
  | 'dark-luxury'
  | 'custom';

export type PieceSetId =
  | 'classic-staunton'
  | 'modern'
  | 'minimalist'
  | 'wooden'
  | 'metallic'
  | 'premium-tournament'
  | 'high-contrast';

export type SimulationSpeed = 'realtime' | 'fast' | 'very-fast' | 'instant';

export type RatingSystemType = 'Elo' | 'Glicko-2';

export interface UserSettings {
  theme: 'light' | 'dark' | 'system';
  boardTheme: BoardThemeId;
  customBoardLight: string;
  customBoardDark: string;
  pieceSet: PieceSetId;
  showCoordinates: boolean;
  highlightLastMove: boolean;
  autoFlipBoard: boolean;
  boardSize: 'compact' | 'standard' | 'large';
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  musicEnabled: boolean;
  animationQuality: 'full' | 'reduced' | 'none';
  simulationSpeed: SimulationSpeed;
  defaultAiStrengthScale: number; // 0.5 to 1.5
  aiThinkingTimeMs: number; // 120 to 1500
  maxConcurrentGames: number; // 1 to 8
  performanceMode: 'balanced' | 'high-depth' | 'battery-saver';
  ratingSystem: RatingSystemType;
  textSize: 'sm' | 'md' | 'lg';
  highContrast: boolean;
  spectatorOnlyMode: boolean;
  safetyCapPolicy: 'exclude' | 'adjudicate';
  onboardingCompleted?: boolean;
  pinnedRivalryIds?: string[];
  quietMode?: boolean;
  notificationsEnabled?: boolean;
  language: 'en';
}

export interface UniverseWorld {
  id: string;
  name: string;
  seed: number;
  season: number;
  calendarMonth: number; // 1..12
  players: AIPlayer[];
  teams: AITeam[];
  tournaments: Tournament[];
  games: GameRecord[];
  press: PressArticle[];
  awards: AwardRecord[];
  challenges: TacticalChallenge[];
  hallOfFameIds: string[];
  activeLiveMatches: LiveMatchState[];
  completedObjectives?: string[];
  dismissedObjectives?: boolean;
  createdAt: number;
  updatedAt: number;
  schemaVersion: number;
}
