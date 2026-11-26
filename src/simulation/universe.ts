import { Chess } from 'chess.js';
import {
  AIPlayer,
  AITeam,
  AwardRecord,
  DerivedCareerStats,
  GameRecord,
  PlayingStyle,
  PressArticle,
  RivalryRecord,
  StrengthLevel,
  TacticalChallenge,
  TimeControlCategory,
  TimeControlConfig,
  Tournament,
  UniverseWorld,
  UserSettings,
} from '../types/chess';
import { calibrateStrengthLevelFromRating, computeCareerArcStage } from './adaptation';
import { createSeededRng } from '../engine/matchRunner';
import { initializeTournamentSchedule } from './tournaments';

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  boardTheme: 'walnut',
  customBoardLight: '#EFE6D5',
  customBoardDark: '#7C5840',
  pieceSet: 'classic-staunton',
  showCoordinates: true,
  highlightLastMove: true,
  autoFlipBoard: false,
  boardSize: 'standard',
  masterVolume: 0.7,
  musicVolume: 0.35,
  sfxVolume: 0.75,
  muted: false,
  musicEnabled: false,
  animationQuality: 'full',
  simulationSpeed: 'fast',
  defaultAiStrengthScale: 1.0,
  aiThinkingTimeMs: 320,
  maxConcurrentGames: 4,
  performanceMode: 'balanced',
  ratingSystem: 'Elo',
  textSize: 'md',
  highContrast: false,
  spectatorOnlyMode: false,
  safetyCapPolicy: 'exclude',
  onboardingCompleted: false,
  pinnedRivalryIds: [],
  quietMode: false,
  notificationsEnabled: false,
  language: 'en',
};

export const STANDARD_TIME_CONTROLS: Record<string, TimeControlConfig> = {
  classical: { category: 'Classical', initialSeconds: 5400, incrementSeconds: 30, label: '90+30 Classical' },
  rapid: { category: 'Rapid', initialSeconds: 900, incrementSeconds: 10, label: '15+10 Rapid' },
  blitz: { category: 'Blitz', initialSeconds: 180, incrementSeconds: 2, label: '3+2 Blitz' },
  bullet: { category: 'Bullet', initialSeconds: 60, incrementSeconds: 1, label: '1+1 Bullet' },
};

// Deduplicate game records by ID to prevent double-counting
export function deduplicateGames(games: GameRecord[]): GameRecord[] {
  const seen = new Set<string>();
  const unique: GameRecord[] = [];
  for (const g of games) {
    if (!g.id || seen.has(g.id)) continue;
    if (g.whiteId === g.blackId) continue;
    seen.add(g.id);
    unique.push(g);
  }
  return unique;
}

export function deriveCareerStats(
  playerId: string,
  rawGames: GameRecord[],
  tournaments: Tournament[]
): DerivedCareerStats {
  const games = deduplicateGames(rawGames).filter(
    (g) =>
      g.result !== '*' &&
      !g.excludedFromOfficialStats &&
      (g.whiteId === playerId || g.blackId === playerId)
  );

  const byTimeControl: DerivedCareerStats['byTimeControl'] = {
    Classical: { games: 0, wins: 0, draws: 0, losses: 0 },
    Rapid: { games: 0, wins: 0, draws: 0, losses: 0 },
    Blitz: { games: 0, wins: 0, draws: 0, losses: 0 },
    Bullet: { games: 0, wins: 0, draws: 0, losses: 0 },
  };

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let whiteGames = 0;
  let whiteWins = 0;
  let whiteDraws = 0;
  let whiteLosses = 0;
  let blackGames = 0;
  let blackWins = 0;
  let blackDraws = 0;
  let blackLosses = 0;

  const vsStronger = { games: 0, wins: 0, draws: 0, losses: 0 };
  const vsWeaker = { games: 0, wins: 0, draws: 0, losses: 0 };
  const openingMap = new Map<string, { eco: string; name: string; games: number; wins: number; draws: number; losses: number }>();

  let curStreakType: 'W' | 'L' | 'D' | 'None' = 'None';
  let curStreakCount = 0;
  let longestWinStreak = 0;
  let runningWin = 0;
  let longestUnbeatenStreak = 0;
  let runningUnbeaten = 0;

  let totalPlies = 0;
  let endgameGames = 0;
  let endgameWins = 0;

  let bestVictory: DerivedCareerStats['bestVictory'] = null;
  let worstDefeat: DerivedCareerStats['worstDefeat'] = null;

  const ordered = [...games].sort((a, b) => a.playedAt - b.playedAt);

  for (const g of ordered) {
    const isWhite = g.whiteId === playerId;
    const outcome: 'W' | 'D' | 'L' =
      g.result === '1/2-1/2'
        ? 'D'
        : (isWhite && g.result === '1-0') || (!isWhite && g.result === '0-1')
        ? 'W'
        : 'L';

    const ownRating = isWhite ? g.whiteRatingBefore : g.blackRatingBefore;
    const oppRating = isWhite ? g.blackRatingBefore : g.whiteRatingBefore;
    const oppId = isWhite ? g.blackId : g.whiteId;

    if (outcome === 'W') wins++;
    else if (outcome === 'D') draws++;
    else losses++;

    if (isWhite) {
      whiteGames++;
      if (outcome === 'W') whiteWins++;
      else if (outcome === 'D') whiteDraws++;
      else whiteLosses++;
    } else {
      blackGames++;
      if (outcome === 'W') blackWins++;
      else if (outcome === 'D') blackDraws++;
      else blackLosses++;
    }

    const tc = byTimeControl[g.timeControl.category];
    tc.games++;
    if (outcome === 'W') tc.wins++;
    else if (outcome === 'D') tc.draws++;
    else tc.losses++;

    if (oppRating > ownRating) {
      vsStronger.games++;
      if (outcome === 'W') vsStronger.wins++;
      else if (outcome === 'D') vsStronger.draws++;
      else vsStronger.losses++;
    } else if (oppRating < ownRating) {
      vsWeaker.games++;
      if (outcome === 'W') vsWeaker.wins++;
      else if (outcome === 'D') vsWeaker.draws++;
      else vsWeaker.losses++;
    }

    const opKey = `${g.eco}::${g.openingName}`;
    const op = openingMap.get(opKey) ?? {
      eco: g.eco,
      name: g.openingName,
      games: 0,
      wins: 0,
      draws: 0,
      losses: 0,
    };
    op.games++;
    if (outcome === 'W') op.wins++;
    else if (outcome === 'D') op.draws++;
    else op.losses++;
    openingMap.set(opKey, op);

    if (outcome === curStreakType) {
      curStreakCount++;
    } else {
      curStreakType = outcome;
      curStreakCount = 1;
    }

    if (outcome === 'W') {
      runningWin++;
      longestWinStreak = Math.max(longestWinStreak, runningWin);
    } else {
      runningWin = 0;
    }

    if (outcome !== 'L') {
      runningUnbeaten++;
      longestUnbeatenStreak = Math.max(longestUnbeatenStreak, runningUnbeaten);
    } else {
      runningUnbeaten = 0;
    }

    totalPlies += g.plyCount;
    if (g.plyCount >= 70) {
      endgameGames++;
      if (outcome === 'W') endgameWins++;
    }

    if (outcome === 'W' && (!bestVictory || oppRating > bestVictory.opponentRating)) {
      bestVictory = {
        gameId: g.id,
        opponentId: oppId,
        opponentRating: oppRating,
        tournamentName: g.tournamentName,
        season: g.season,
      };
    }

    if (outcome === 'L' && (!worstDefeat || oppRating < worstDefeat.opponentRating)) {
      worstDefeat = {
        gameId: g.id,
        opponentId: oppId,
        opponentRating: oppRating,
        tournamentName: g.tournamentName,
        season: g.season,
      };
    }
  }

  const total = games.length;
  const tournamentAppearances = tournaments.filter(
    (t) => !t.rules.isTeamTournament && t.participantIds.includes(playerId)
  ).length;
  const championships = tournaments.filter(
    (t) => t.status === 'Completed' && t.championId === playerId
  ).length;
  const runnerUps = tournaments.filter(
    (t) => t.status === 'Completed' && t.runnerUpId === playerId
  ).length;

  return {
    playerId,
    games: total,
    wins,
    draws,
    losses,
    winRate: total > 0 ? Number((((wins + draws * 0.5) / total) * 100).toFixed(1)) : 0,
    whiteGames,
    whiteWins,
    whiteDraws,
    whiteLosses,
    blackGames,
    blackWins,
    blackDraws,
    blackLosses,
    byTimeControl,
    vsStronger,
    vsWeaker,
    openingStats: Array.from(openingMap.values()).sort((a, b) => b.games - a.games),
    currentStreak: { type: curStreakType, count: curStreakCount },
    longestWinStreak,
    longestUnbeatenStreak,
    bestVictory,
    worstDefeat,
    tournamentAppearances,
    championships,
    runnerUps,
    averageGameLength: total > 0 ? Math.round(totalPlies / total / 2) : 0,
    endgameWins,
    endgameGames,
  };
}

export function deriveHeadToHead(
  playerA: AIPlayer,
  playerB: AIPlayer,
  rawGames: GameRecord[]
): RivalryRecord | null {
  const games = deduplicateGames(rawGames)
    .filter(
      (g) =>
        g.result !== '*' &&
        !g.excludedFromOfficialStats &&
        ((g.whiteId === playerA.id && g.blackId === playerB.id) ||
          (g.whiteId === playerB.id && g.blackId === playerA.id))
    )
    .sort((a, b) => a.season - b.season || a.roundNumber - b.roundNumber || a.playedAt - b.playedAt);

  if (games.length === 0) return null;

  let winsA = 0;
  let winsB = 0;
  let draws = 0;
  let whiteWinsA = 0;
  let blackWinsA = 0;
  let finalMeetings = 0;
  let totalPly = 0;
  let totalRatingDiff = 0;

  let curStreakId: string | null = null;
  let curStreakCount = 0;
  let runA = 0;
  let runB = 0;
  let longestStreakA = 0;
  let longestStreakB = 0;

  let closestGame: GameRecord | null = null;
  let closestScore = Infinity;
  let importantVictoryGame: GameRecord | null = null;
  let importantScore = -Infinity;
  const tournamentsSeen = new Set<string>();

  const timeline: RivalryRecord['timeline'] = [];

  for (const g of games) {
    tournamentsSeen.add(g.tournamentId);
    if (g.isFinalMatch) finalMeetings++;
    totalPly += g.plyCount;
    totalRatingDiff += Math.abs(g.whiteRatingBefore - g.blackRatingBefore);

    const aIsWhite = g.whiteId === playerA.id;
    let winnerId: string | 'Draw' = 'Draw';

    if (g.result === '1-0') {
      winnerId = g.whiteId;
      if (aIsWhite) {
        winsA++;
        whiteWinsA++;
      } else {
        winsB++;
      }
    } else if (g.result === '0-1') {
      winnerId = g.blackId;
      if (!aIsWhite) {
        winsA++;
        blackWinsA++;
      } else {
        winsB++;
      }
    } else {
      draws++;
    }

    if (winnerId === playerA.id) {
      runA++;
      runB = 0;
      longestStreakA = Math.max(longestStreakA, runA);
      if (curStreakId === playerA.id) curStreakCount++;
      else {
        curStreakId = playerA.id;
        curStreakCount = 1;
      }
    } else if (winnerId === playerB.id) {
      runB++;
      runA = 0;
      longestStreakB = Math.max(longestStreakB, runB);
      if (curStreakId === playerB.id) curStreakCount++;
      else {
        curStreakId = playerB.id;
        curStreakCount = 1;
      }
    } else {
      runA = 0;
      runB = 0;
      curStreakId = null;
      curStreakCount = 0;
    }

    // Closest game: highest ply draw or narrowest eval swing decisive game
    const maxEval = g.moves.reduce((m, mv) => Math.max(m, Math.abs(mv.evalCp)), 0);
    const closenessMetric = g.result === '1/2-1/2' ? Math.max(0, 100 - g.plyCount) : maxEval;
    if (closenessMetric < closestScore) {
      closestScore = closenessMetric;
      closestGame = g;
    }

    // Important victory MUST be a verified decisive win (1-0 or 0-1), never a draw
    if (g.result === '1-0' || g.result === '0-1') {
      const upsetMargin = g.isNotableUpset
        ? Math.abs(g.whiteRatingBefore - g.blackRatingBefore)
        : 0;
      const rankScore = (g.isFinalMatch ? 1000 : 0) + upsetMargin + (g.season * 0.1);
      if (rankScore >= importantScore) {
        importantScore = rankScore;
        importantVictoryGame = g;
      }
    }

    const winnerName =
      winnerId === playerA.id ? playerA.name : winnerId === playerB.id ? playerB.name : 'Draw';
    const importedTag = g.isImported ? ' · Imported Record' : '';
    timeline.push({
      gameId: g.id,
      season: g.season,
      tournamentName: g.tournamentName,
      roundNumber: g.roundNumber,
      winnerId,
      summary:
        winnerId === 'Draw'
          ? `Drawn in ${Math.ceil(g.plyCount / 2)} moves (${g.openingName})${importedTag}`
          : `${winnerName} won by ${g.termination} in ${Math.ceil(g.plyCount / 2)} moves (${g.openingName})${importedTag}`,
    });
  }

  const total = games.length;
  const closenessFactor = 1 - Math.abs(winsA - winsB) / Math.max(1, total);
  const intensityScore = Math.min(
    100,
    Math.round(
      total * 8 +
        finalMeetings * 16 +
        closenessFactor * 22 +
        Math.max(longestStreakA, longestStreakB) * 5 +
        (playerA.contract.teamId &&
        playerB.contract.teamId &&
        playerA.contract.teamId !== playerB.contract.teamId
          ? 6
          : 0)
    )
  );

  // Strictly factual contextual narrative derived from verified records
  const parts: string[] = [];
  parts.push(
    `${playerA.name} and ${playerB.name} have contested ${total} official match${total === 1 ? '' : 'es'} across ${tournamentsSeen.size} tournament${tournamentsSeen.size === 1 ? '' : 's'}.`
  );
  if (winsA > winsB) {
    parts.push(`${playerA.name} leads the head-to-head ${winsA}–${winsB} (with ${draws} draw${draws === 1 ? '' : 's'}).`);
  } else if (winsB > winsA) {
    parts.push(`${playerB.name} leads the head-to-head ${winsB}–${winsA} (with ${draws} draw${draws === 1 ? '' : 's'}).`);
  } else {
    parts.push(`The rivalry stands dead even at ${winsA}–${winsB} (${draws} draws).`);
  }
  if (finalMeetings > 0) {
    parts.push(`They have clashed in ${finalMeetings} championship final${finalMeetings === 1 ? '' : 's'}.`);
  }

  return {
    id: [playerA.id, playerB.id].sort().join('::'),
    playerAId: playerA.id,
    playerBId: playerB.id,
    totalGames: total,
    winsA,
    winsB,
    draws,
    whiteWinsA,
    blackWinsA,
    tournamentMeetings: tournamentsSeen.size,
    finalMeetings,
    longestStreakA,
    longestStreakB,
    currentStreakPlayerId: curStreakId,
    currentStreakCount: curStreakCount,
    avgPly: Math.round(totalPly / total / 2),
    avgRatingDiff: Math.round(totalRatingDiff / total),
    intensityScore,
    latestGameId: games[games.length - 1].id,
    closestGameId: closestGame?.id ?? null,
    importantVictoryGameId: importantVictoryGame?.id ?? null,
    narrative: parts.join(' '),
    timeline: timeline.reverse(),
  };
}

export function deriveAllRivalries(
  players: AIPlayer[],
  rawGames: GameRecord[]
): RivalryRecord[] {
  const games = deduplicateGames(rawGames);
  const pairKeys = new Set<string>();
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const rivalries: RivalryRecord[] = [];

  for (const g of games) {
    const key = [g.whiteId, g.blackId].sort().join('::');
    if (pairKeys.has(key)) continue;
    pairKeys.add(key);

    const [idA, idB] = key.split('::');
    const pA = playerMap.get(idA);
    const pB = playerMap.get(idB);
    if (!pA || !pB) continue;

    const r = deriveHeadToHead(pA, pB, games);
    if (r && r.totalGames >= 2) {
      rivalries.push(r);
    }
  }

  return rivalries.sort((a, b) => b.intensityScore - a.intensityScore);
}

export function extractTacticalChallenges(
  games: GameRecord[],
  players: AIPlayer[],
  limit = 16
): TacticalChallenge[] {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const challenges: TacticalChallenge[] = [];

  for (const g of [...games].reverse()) {
    if (challenges.length >= limit) break;
    if (g.moves.length < 12) continue;

    const chess = new Chess();
    let prevEval = 0;
    for (let i = 0; i < g.moves.length - 1; i++) {
      const mv = g.moves[i];
      const nextMv = g.moves[i + 1];
      try {
        chess.move(mv.san);
      } catch {
        break;
      }
      // Look for big blunder followed by punishing move or sharp tactical swing
      const swing = Math.abs(nextMv.evalCp - mv.evalCp);
      if (mv.isBlunder && swing >= 220) {
        const fenBeforeNext = chess.fen();
        const w = playerMap.get(g.whiteId);
        const b = playerMap.get(g.blackId);
        challenges.push({
          id: `chal_${g.id}_${nextMv.ply}`,
          sourceGameId: g.id,
          fen: fenBeforeNext,
          sideToMove: chess.turn(),
          bestMoveSan: nextMv.san,
          blunderMoveSan: mv.san,
          evalSwingCp: swing,
          whiteName: w?.name ?? 'White',
          blackName: b?.name ?? 'Black',
          tournamentName: g.tournamentName,
          season: g.season,
        });
        break;
      }
      prevEval = mv.evalCp;
    }
    void prevEval;
  }

  return challenges;
}

export function generatePressForTournament(
  tournament: Tournament,
  players: AIPlayer[],
  teams: AITeam[],
  games: GameRecord[]
): PressArticle[] {
  const articles: PressArticle[] = [];
  const tGames = games.filter((g) => g.tournamentId === tournament.id);
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  if (tournament.championId) {
    const champName = tournament.rules.isTeamTournament
      ? teamMap.get(tournament.championId)?.name ?? 'Champion'
      : playerMap.get(tournament.championId)?.name ?? 'Champion';
    const runnerName = tournament.runnerUpId
      ? tournament.rules.isTeamTournament
        ? teamMap.get(tournament.runnerUpId)?.name
        : playerMap.get(tournament.runnerUpId)?.name
      : undefined;

    const topStanding = tournament.standings[0];
    articles.push({
      id: `press_t_${tournament.id}`,
      season: tournament.season,
      headline: `${champName} Claims ${tournament.name} Crown`,
      category: 'Tournament',
      body: `${champName} secured the ${tournament.name} title in Season ${tournament.season}${
        topStanding ? ` with ${topStanding.points} points (${topStanding.wins}W-${topStanding.draws}D-${topStanding.losses}L)` : ''
      }${runnerName ? `, finishing ahead of runner-up ${runnerName}` : ''}.`,
      relatedPlayerIds: tournament.rules.isTeamTournament ? [] : [tournament.championId],
      relatedTeamIds: tournament.rules.isTeamTournament ? [tournament.championId] : [],
      createdAt: Date.now(),
    });
  }

  // Notable upsets in this tournament
  const upsets = tGames.filter((g) => g.isNotableUpset);
  if (upsets.length > 0) {
    const u = upsets[0];
    const winner = u.result === '1-0' ? playerMap.get(u.whiteId) : playerMap.get(u.blackId);
    const loser = u.result === '1-0' ? playerMap.get(u.blackId) : playerMap.get(u.whiteId);
    if (winner && loser) {
      const gap = Math.abs(u.whiteRatingBefore - u.blackRatingBefore);
      articles.push({
        id: `press_upset_${u.id}`,
        season: tournament.season,
        headline: `Shock Upset: ${winner.name} Topples ${loser.name}`,
        category: 'Upset',
        body: `Overcoming a ${gap}-point rating deficit in Round ${u.roundNumber} of ${tournament.name}, ${winner.name} defeated ${loser.name} via ${u.termination} in ${Math.ceil(u.plyCount / 2)} moves (${u.openingName}).`,
        relatedPlayerIds: [winner.id, loser.id],
        relatedTeamIds: [],
        relatedGameId: u.id,
        createdAt: Date.now(),
      });
    }
  }

  return articles;
}

export function computeSeasonAwards(
  season: number,
  players: AIPlayer[],
  teams: AITeam[],
  games: GameRecord[],
  tournaments: Tournament[]
): AwardRecord[] {
  const sGames = deduplicateGames(games).filter(
    (g) => g.season === season && g.result !== '*' && !g.excludedFromOfficialStats
  );
  if (sGames.length === 0) return [];

  const awards: AwardRecord[] = [];
  const scoreMap = new Map<string, { wins: number; games: number; atkWins: number; defDrawsOrWins: number }>();

  for (const g of sGames) {
    const w = scoreMap.get(g.whiteId) ?? { wins: 0, games: 0, atkWins: 0, defDrawsOrWins: 0 };
    const b = scoreMap.get(g.blackId) ?? { wins: 0, games: 0, atkWins: 0, defDrawsOrWins: 0 };
    w.games++;
    b.games++;
    if (g.result === '1-0') {
      w.wins++;
      if (g.plyCount <= 75) w.atkWins++;
    } else if (g.result === '0-1') {
      b.wins++;
      if (g.plyCount <= 75) b.atkWins++;
    } else {
      w.defDrawsOrWins++;
      b.defDrawsOrWins++;
    }
    scoreMap.set(g.whiteId, w);
    scoreMap.set(g.blackId, b);
  }

  const eligible = players.filter((p) => (scoreMap.get(p.id)?.games ?? 0) >= 2);
  if (eligible.length > 0) {
    const poty = [...eligible].sort((a, b) => {
      const sa = (scoreMap.get(a.id)?.wins ?? 0) * 100 + a.ratings.classical;
      const sb = (scoreMap.get(b.id)?.wins ?? 0) * 100 + b.ratings.classical;
      return sb - sa;
    })[0];
    const potyStats = scoreMap.get(poty.id)!;
    awards.push({
      id: `award_poty_s${season}`,
      season,
      title: 'Player of the Season',
      winnerId: poty.id,
      winnerType: 'Player',
      statSummary: `${potyStats.wins} wins in ${potyStats.games} games · Rating ${poty.ratings.classical}`,
    });

    const young = eligible.filter((p) => p.age <= 22).sort((a, b) => b.ratings.classical - a.ratings.classical)[0];
    if (young) {
      awards.push({
        id: `award_young_s${season}`,
        season,
        title: 'Best Young Prospect',
        winnerId: young.id,
        winnerType: 'Player',
        statSummary: `Age ${young.age} · Rating ${young.ratings.classical}`,
      });
    }

    const attacker = [...eligible].sort(
      (a, b) => (scoreMap.get(b.id)?.atkWins ?? 0) - (scoreMap.get(a.id)?.atkWins ?? 0)
    )[0];
    awards.push({
      id: `award_atk_s${season}`,
      season,
      title: 'Best Attacker',
      winnerId: attacker.id,
      winnerType: 'Player',
      statSummary: `${scoreMap.get(attacker.id)?.atkWins ?? 0} decisive tactical wins`,
    });
  }

  const seasonTeamChamps = tournaments.filter(
    (t) => t.season === season && t.status === 'Completed' && t.rules.isTeamTournament && t.championId
  );
  const bestTeam =
    (seasonTeamChamps[0]?.championId && teams.find((t) => t.id === seasonTeamChamps[0].championId)) ||
    [...teams].sort((a, b) => b.championships - a.championships || b.reputation - a.reputation)[0];
  if (bestTeam) {
    awards.push({
      id: `award_team_s${season}`,
      season,
      title: 'Club of the Season',
      winnerId: bestTeam.id,
      winnerType: 'Team',
      statSummary: `${bestTeam.championships} titles · Reputation ${bestTeam.reputation}`,
    });
  }

  return awards;
}

export interface WorldRecordEntry {
  category: string;
  holderName: string;
  holderId: string;
  value: string;
  detail: string;
  gameId?: string;
}

export function computeWorldRecords(
  players: AIPlayer[],
  games: GameRecord[],
  tournaments: Tournament[]
): WorldRecordEntry[] {
  const uniqueGames = deduplicateGames(games).filter(
    (g) => g.result !== '*' && !g.excludedFromOfficialStats
  );
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const records: WorldRecordEntry[] = [];

  if (players.length > 0) {
    const peakHolder = [...players].sort((a, b) => b.ratings.peakClassical - a.ratings.peakClassical)[0];
    records.push({
      category: 'Highest Peak Classical Rating',
      holderName: peakHolder.name,
      holderId: peakHolder.id,
      value: `${peakHolder.ratings.peakClassical} Elo`,
      detail: `${peakHolder.nationality} · ${peakHolder.style}`,
    });

    const topTitles = [...players].sort((a, b) => b.titles.length - a.titles.length)[0];
    if (topTitles.titles.length > 0) {
      records.push({
        category: 'Most Championship Titles',
        holderName: topTitles.name,
        holderId: topTitles.id,
        value: `${topTitles.titles.length} Titles`,
        detail: topTitles.titles.slice(0, 3).join(', '),
      });
    }
  }

  if (uniqueGames.length > 0) {
    const checkmates = uniqueGames.filter((g) => g.termination === 'Checkmate');
    if (checkmates.length > 0) {
      const fastest = [...checkmates].sort((a, b) => a.plyCount - b.plyCount)[0];
      const winner = fastest.result === '1-0' ? playerMap.get(fastest.whiteId) : playerMap.get(fastest.blackId);
      if (winner) {
        records.push({
          category: 'Fastest Checkmate',
          holderName: winner.name,
          holderId: winner.id,
          value: `${Math.ceil(fastest.plyCount / 2)} Moves`,
          detail: `vs ${
            fastest.result === '1-0'
              ? playerMap.get(fastest.blackId)?.name
              : playerMap.get(fastest.whiteId)?.name
          } (${fastest.tournamentName})`,
          gameId: fastest.id,
        });
      }
    }

    const longest = [...uniqueGames].sort((a, b) => b.plyCount - a.plyCount)[0];
    records.push({
      category: 'Longest Recorded Battle',
      holderName: `${playerMap.get(longest.whiteId)?.name ?? 'White'} vs ${
        playerMap.get(longest.blackId)?.name ?? 'Black'
      }`,
      holderId: longest.whiteId,
      value: `${Math.ceil(longest.plyCount / 2)} Moves`,
      detail: `${longest.result} (${longest.termination}) in ${longest.tournamentName}`,
      gameId: longest.id,
    });

    // Biggest Upset
    const upsets = uniqueGames.filter(
      (g) =>
        (g.result === '1-0' && g.whiteRatingBefore < g.blackRatingBefore) ||
        (g.result === '0-1' && g.blackRatingBefore < g.whiteRatingBefore)
    );
    if (upsets.length > 0) {
      const biggest = [...upsets].sort(
        (a, b) =>
          Math.abs(b.whiteRatingBefore - b.blackRatingBefore) -
          Math.abs(a.whiteRatingBefore - a.blackRatingBefore)
      )[0];
      const winner = biggest.result === '1-0' ? playerMap.get(biggest.whiteId) : playerMap.get(biggest.blackId);
      const loser = biggest.result === '1-0' ? playerMap.get(biggest.blackId) : playerMap.get(biggest.whiteId);
      if (winner && loser) {
        records.push({
          category: 'Greatest Rating Upset',
          holderName: winner.name,
          holderId: winner.id,
          value: `+${Math.abs(biggest.whiteRatingBefore - biggest.blackRatingBefore)} Elo Gap`,
          detail: `Defeated ${loser.name} in ${biggest.tournamentName}`,
          gameId: biggest.id,
        });
      }
    }
  }

  // Longest unbeaten streak across all players
  let bestStreak = 0;
  let streakPlayer: AIPlayer | null = null;
  for (const p of players) {
    const st = deriveCareerStats(p.id, uniqueGames, tournaments);
    if (st.longestUnbeatenStreak > bestStreak) {
      bestStreak = st.longestUnbeatenStreak;
      streakPlayer = p;
    }
  }
  if (streakPlayer && bestStreak > 0) {
    records.push({
      category: 'Longest Unbeaten Streak',
      holderName: streakPlayer.name,
      holderId: streakPlayer.id,
      value: `${bestStreak} Games`,
      detail: `Career record across official events`,
    });
  }

  return records;
}

export function generateDocumentaryStory(
  player: AIPlayer,
  games: GameRecord[],
  tournaments: Tournament[],
  players: AIPlayer[]
): Array<{ chapter: string; title: string; detail: string }> {
  const stats = deriveCareerStats(player.id, games, tournaments);
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const chapters: Array<{ chapter: string; title: string; detail: string }> = [];

  chapters.push({
    chapter: 'Chapter I — Origins',
    title: `${player.name} (${player.nationality})`,
    detail: `Entered the chess world at age ${player.age} as a ${player.style} (${player.strengthLevel}). ${player.chessIdentity}`,
  });

  if (stats.games > 0) {
    chapters.push({
      chapter: 'Chapter II — Competitive Record',
      title: `${stats.games} Official Games · ${stats.winRate}% Score`,
      detail: `Compiled ${stats.wins} wins, ${stats.draws} draws, and ${stats.losses} losses across all time controls, reaching a peak Classical rating of ${player.ratings.peakClassical}.`,
    });
  }

  if (stats.bestVictory) {
    const opp = playerMap.get(stats.bestVictory.opponentId);
    chapters.push({
      chapter: 'Chapter III — Signature Triumph',
      title: `Defeating ${opp?.name ?? 'Top Rival'} (${stats.bestVictory.opponentRating})`,
      detail: `Delivered one of the defining victories of their career during Season ${stats.bestVictory.season} at ${stats.bestVictory.tournamentName}.`,
    });
  }

  if (player.titles.length > 0) {
    chapters.push({
      chapter: 'Chapter IV — Championship Legacy',
      title: `${player.titles.length} Major Title${player.titles.length === 1 ? '' : 's'}`,
      detail: `Captured honors including ${player.titles.join(', ')}.`,
    });
  }

  return chapters;
}

const FIRST_NAMES = [
  'Viktor', 'Elena', 'Magnus', 'Sora', 'Levon', 'Ananya', 'Mateo', 'Nadia',
  'Henrik', 'Mei', 'Tariq', 'Clara', 'Bastian', 'Yuki', 'Ilya', 'Camille',
  'Darius', 'Freya', 'Rohan', 'Zofia', 'Kieran', 'Amara', 'Stefan', 'Lina',
];

const LAST_NAMES = [
  'Kovalev', 'Lindqvist', 'Takahashi', 'Vermeulen', 'Petrosyan', 'Deshmukh',
  'Morales', 'Sokolova', 'Al-Mansoor', 'Moreau', 'Bauer', 'Nakamura',
  'Volkov', 'Bergstrom', 'Vargas', 'Nowak', 'Okafor', 'Keller',
  'Ramos', 'Nieminen', 'Bhatia', 'Dubois', 'Karpov', 'Solberg',
];

const NATIONS: Array<{ country: string; flag: string }> = [
  { country: 'Norway', flag: '🇳🇴' },
  { country: 'India', flag: '🇮🇳' },
  { country: 'Germany', flag: '🇩🇪' },
  { country: 'Japan', flag: '🇯🇵' },
  { country: 'Poland', flag: '🇵🇱' },
  { country: 'Spain', flag: '🇪🇸' },
  { country: 'France', flag: '🇫🇷' },
  { country: 'Armenia', flag: '🇦🇲' },
  { country: 'Netherlands', flag: '🇳🇱' },
  { country: 'Brazil', flag: '🇧🇷' },
  { country: 'Canada', flag: '🇨🇦' },
  { country: 'Nigeria', flag: '🇳🇬' },
];

const ALL_STYLES: PlayingStyle[] = [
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

const STYLE_OPENINGS: Record<PlayingStyle, string[]> = {
  'Aggressive Attacker': ['C51', 'B90', 'C30', 'E60'],
  'Positional Strategist': ['D30', 'E00', 'C60', 'A20'],
  'Tactical Specialist': ['B70', 'C45', 'D80', 'C11'],
  'Defensive Specialist': ['B10', 'C65', 'D10', 'C42'],
  'Counterattack Expert': ['E60', 'D80', 'B33', 'B02'],
  'Endgame Specialist': ['C65', 'D02', 'E20', 'A15'],
  'Opening Theorist': ['C88', 'B90', 'E00', 'D30'],
  'Unpredictable Creative': ['A00', 'B02', 'A80', 'A45'],
  'Solid Universal': ['C53', 'D06', 'E20', 'C50'],
  'High-Risk High-Reward': ['C30', 'A57', 'C51', 'B70'],
  'Rapid & Blitz Specialist': ['B20', 'D02', 'B01', 'C25'],
};

export function createAIPlayerFromTemplate(params: {
  id?: string;
  name: string;
  nationality: string;
  flag: string;
  age: number;
  initialRating: number;
  potentialRating: number;
  style: PlayingStyle;
  preferredColor?: 'White' | 'Black' | 'Balanced';
  chessIdentity?: string;
  isLegend?: boolean;
  seed?: number;
}): AIPlayer {
  const rng = createSeededRng(params.seed ?? Math.floor(Math.random() * 1_000_000));
  const baseSkill = Math.max(30, Math.min(95, Math.round((params.initialRating - 800) / 22)));
  const boost = (cond: boolean, amt = 14) => Math.min(99, Math.max(20, baseSkill + (cond ? amt : Math.round((rng() - 0.5) * 14))));

  const attributes = {
    tactical: boost(params.style === 'Tactical Specialist' || params.style === 'Aggressive Attacker'),
    positional: boost(params.style === 'Positional Strategist' || params.style === 'Solid Universal'),
    endgame: boost(params.style === 'Endgame Specialist'),
    openingPrep: boost(params.style === 'Opening Theorist'),
    timeManagement: boost(params.style === 'Rapid & Blitz Specialist'),
    riskTolerance: boost(params.style === 'High-Risk High-Reward' || params.style === 'Unpredictable Creative', 22),
    aggression: boost(params.style === 'Aggressive Attacker' || params.style === 'High-Risk High-Reward', 20),
    defensiveDiscipline: boost(params.style === 'Defensive Specialist' || params.style === 'Counterattack Expert', 18),
    consistency: boost(params.style === 'Solid Universal' || params.style === 'Positional Strategist', 14),
    resilience: boost(params.style === 'Counterattack Expert' || params.style === 'Endgame Specialist', 15),
  };

  const r = Math.round(params.initialRating);
  const strengthLevel: StrengthLevel = calibrateStrengthLevelFromRating(r);

  return {
    id: params.id ?? `pl_${Date.now()}_${Math.floor(rng() * 99999)}`,
    name: params.name,
    nationality: params.nationality,
    flag: params.flag,
    age: params.age,
    chessIdentity:
      params.chessIdentity ??
      `A ${params.style.toLowerCase()} known for disciplined preparation and sharp competitive instinct.`,
    isLegend: params.isLegend,
    strengthLevel,
    style: params.style,
    preferredColor: params.preferredColor ?? 'Balanced',
    preferredOpenings: STYLE_OPENINGS[params.style] ?? ['C50', 'D06'],
    attributes,
    ratings: {
      classical: r,
      rapid: r + Math.round((rng() - 0.5) * 35),
      blitz: r + Math.round((rng() - 0.5) * 45) + (params.style === 'Rapid & Blitz Specialist' ? 60 : 0),
      bullet: r + Math.round((rng() - 0.5) * 55) + (params.style === 'Rapid & Blitz Specialist' ? 75 : 0),
      peakClassical: r,
      peakRapid: r,
      peakBlitz: r,
      rd: 85,
      volatility: 0.06,
      history: [],
    },
    development: {
      potentialRating: Math.max(r, Math.round(params.potentialRating)),
      arcStage: computeCareerArcStage(params.age, r, r, params.potentialRating, 0, 0, false),
      form: 0,
      experienceGames: 0,
      trainingFocus: params.style === 'Endgame Specialist' ? 'endgame' : params.style === 'Tactical Specialist' ? 'tactical' : 'openingPrep',
      identifiedWeaknesses: [],
      recommendedTraining: 'Build opening depth and tactical sharpness.',
      trainingHistory: [],
    },
    memories: {},
    contract: {
      teamId: null,
      role: 'Free Agent',
      seasonsRemaining: 0,
      loyalty: 65,
      salary: Math.round(r * 10),
    },
    chemistry: {},
    titles: [],
    prizeMoney: 0,
    reputation: Math.min(95, Math.max(15, Math.round((r - 1000) / 20))),
    retired: false,
    avatarSeed: Math.floor(rng() * 100000),
    createdAt: Date.now(),
  };
}

export function generateYouthProspect(seed: number, index = 0): AIPlayer {
  const rng = createSeededRng(seed + index * 313);
  const f = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
  const l = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
  const nat = NATIONS[Math.floor(rng() * NATIONS.length)];
  const style = ALL_STYLES[Math.floor(rng() * ALL_STYLES.length)];
  const age = 15 + Math.floor(rng() * 5);
  const initR = 1480 + Math.floor(rng() * 520);
  const potR = Math.min(2860, initR + 350 + Math.floor(rng() * 520));

  return createAIPlayerFromTemplate({
    id: `pl_youth_${seed}_${index}`,
    name: `${f} ${l}`,
    nationality: nat.country,
    flag: nat.flag,
    age,
    initialRating: initR,
    potentialRating: potR,
    style,
    chessIdentity: `Academy youth prospect (${age}y) projecting toward ${potR} peak Elo.`,
    seed: seed + index * 97,
  });
}

export function generateChessLegendArchetypes(): AIPlayer[] {
  const archetypes = [
    {
      id: 'legend_fictional_1',
      name: 'Mikhail Voronov (Legend)',
      nationality: 'Estonia',
      flag: '🇪🇪',
      age: 34,
      initialRating: 2745,
      potentialRating: 2810,
      style: 'Aggressive Attacker' as PlayingStyle,
      chessIdentity: 'Fictional historical archetype modeled on romantic attacking sacrifice masters.',
    },
    {
      id: 'legend_fictional_2',
      name: 'Aurelia Vance-Stein (Legend)',
      nationality: 'Austria',
      flag: '🇦🇹',
      age: 36,
      initialRating: 2730,
      potentialRating: 2795,
      style: 'Positional Strategist' as PlayingStyle,
      chessIdentity: 'Fictional historical archetype modeled on classical positional structure pioneers.',
    },
    {
      id: 'legend_fictional_3',
      name: 'Rafael Santoro (Legend)',
      nationality: 'Cuba',
      flag: '🇨🇺',
      age: 31,
      initialRating: 2755,
      potentialRating: 2820,
      style: 'Endgame Specialist' as PlayingStyle,
      chessIdentity: 'Fictional historical archetype famed for crystal-clear endgame precision.',
    },
    {
      id: 'legend_fictional_4',
      name: 'Klara Lindholm-Zuk (Legend)',
      nationality: 'Sweden',
      flag: '🇸🇪',
      age: 29,
      initialRating: 2720,
      potentialRating: 2785,
      style: 'Hypermodern' as unknown as PlayingStyle,
      chessIdentity: 'Fictional historical archetype pioneering flank control and counterattacks.',
    },
  ];

  return archetypes.map((a, idx) =>
    createAIPlayerFromTemplate({
      ...a,
      style: ALL_STYLES.includes(a.style) ? a.style : 'Counterattack Expert',
      isLegend: true,
      seed: 42000 + idx,
    })
  );
}

export function createDefaultUniverse(name = 'Prime Chess Federation', seed = 202611): UniverseWorld {
  const rng = createSeededRng(seed);

  const coreRoster: Array<{
    name: string;
    natIdx: number;
    age: number;
    rating: number;
    pot: number;
    style: PlayingStyle;
    teamIdx: number | null;
    identity: string;
  }> = [
    { name: 'Viktor Kovalev', natIdx: 0, age: 29, rating: 2790, pot: 2840, style: 'Solid Universal', teamIdx: 0, identity: 'Reigning circuit powerhouse known for relentless endgame pressure.' },
    { name: 'Ananya Deshmukh', natIdx: 1, age: 22, rating: 2745, pot: 2855, style: 'Tactical Specialist', teamIdx: 1, identity: 'Prodigy tactician feared for deep sacrifices in sharp Sicilian lines.' },
    { name: 'Elena Lindqvist', natIdx: 2, age: 27, rating: 2715, pot: 2760, style: 'Positional Strategist', teamIdx: 2, identity: 'Master of long-term pawn structures and quiet prophylaxis.' },
    { name: 'Sora Takahashi', natIdx: 3, age: 24, rating: 2690, pot: 2790, style: 'Rapid & Blitz Specialist', teamIdx: 3, identity: 'Lightning calculator who thrives under severe time pressure.' },
    { name: 'Levon Petrosyan', natIdx: 7, age: 33, rating: 2675, pot: 2710, style: 'Defensive Specialist', teamIdx: 0, identity: 'Iron defender capable of holding fortress endgames from worse positions.' },
    { name: 'Nadia Sokolova', natIdx: 4, age: 25, rating: 2650, pot: 2750, style: 'Aggressive Attacker', teamIdx: 1, identity: 'King-hunt specialist who plays sharp gambits with the White pieces.' },
    { name: 'Mateo Morales', natIdx: 5, age: 26, rating: 2630, pot: 2700, style: 'Counterattack Expert', teamIdx: 2, identity: 'Thrives on dynamic imbalances in the King\'s Indian and Grünfeld.' },
    { name: 'Camille Moreau', natIdx: 6, age: 30, rating: 2610, pot: 2660, style: 'Opening Theorist', teamIdx: 3, identity: 'Encyclopedic preparation expert who wins games out of the opening.' },
    { name: 'Rohan Bhatia', natIdx: 1, age: 19, rating: 2560, pot: 2790, style: 'Unpredictable Creative', teamIdx: 1, identity: 'Teenage sensation playing offbeat hypermodern setups.' },
    { name: 'Zofia Nowak', natIdx: 4, age: 28, rating: 2540, pot: 2620, style: 'Endgame Specialist', teamIdx: 0, identity: 'Technical grinder who converts microscopic rook-ending edges.' },
    { name: 'Henrik Solberg', natIdx: 0, age: 35, rating: 2515, pot: 2550, style: 'Solid Universal', teamIdx: 2, identity: 'Seasoned team captain and reliable anchor on board three.' },
    { name: 'Amara Okafor', natIdx: 11, age: 21, rating: 2495, pot: 2730, style: 'High-Risk High-Reward', teamIdx: 3, identity: 'Fearless attacker rising rapidly through international opens.' },
    { name: 'Bastian Keller', natIdx: 2, age: 23, rating: 2440, pot: 2640, style: 'Positional Strategist', teamIdx: 0, identity: 'Methodical Catalan specialist building toward GM elite tier.' },
    { name: 'Mei Nakamura', natIdx: 3, age: 20, rating: 2410, pot: 2680, style: 'Tactical Specialist', teamIdx: 1, identity: 'Sharp calculation prodigy recruited by the Apex Academy.' },
    { name: 'Darius Vargas', natIdx: 9, age: 31, rating: 2370, pot: 2440, style: 'Counterattack Expert', teamIdx: 2, identity: 'Experienced club stalwart with lethal counterplay.' },
    { name: 'Freya Bergstrom', natIdx: 8, age: 24, rating: 2330, pot: 2530, style: 'Opening Theorist', teamIdx: 3, identity: 'Methodical theoretician leading club preparation sessions.' },
    { name: 'Tariq Al-Mansoor', natIdx: 10, age: 26, rating: 2240, pot: 2420, style: 'Aggressive Attacker', teamIdx: 0, identity: 'Dynamic club master seeking breakthrough international norms.' },
    { name: 'Clara Vermeulen', natIdx: 8, age: 18, rating: 2180, pot: 2580, style: 'Endgame Specialist', teamIdx: 2, identity: 'Rising junior prospect with mature technical judgment.' },
    { name: 'Ilya Volkov', natIdx: 4, age: 39, rating: 2090, pot: 2150, style: 'Defensive Specialist', teamIdx: null, identity: 'Veteran circuit journeyman and formidable Swiss spoiler.' },
    { name: 'Yuki Sato', natIdx: 3, age: 17, rating: 1960, pot: 2490, style: 'Rapid & Blitz Specialist', teamIdx: null, identity: 'Free-agent speed-chess talent awaiting a club contract.' },
    { name: 'Kieran Byrne', natIdx: 10, age: 22, rating: 1820, pot: 2260, style: 'High-Risk High-Reward', teamIdx: null, identity: 'Entertaining intermediate tactician playing bold sacrifices.' },
    { name: 'Lina Bauer', natIdx: 2, age: 16, rating: 1640, pot: 2310, style: 'Positional Strategist', teamIdx: null, identity: 'Developing academy student refining foundational strategy.' },
    { name: 'Stefan Novak', natIdx: 5, age: 21, rating: 1410, pot: 2050, style: 'Solid Universal', teamIdx: null, identity: 'Ambitious club competitor climbing the regional circuit.' },
    { name: 'Omar Diallo', natIdx: 11, age: 15, rating: 1120, pot: 1980, style: 'Aggressive Attacker', teamIdx: null, identity: 'Young newcomer entering their very first competitive season.' },
  ];

  const teams: AITeam[] = [
    {
      id: 'team_nordic_crown',
      name: 'Nordic Crown Chess Club',
      shortCode: 'NCC',
      primaryColor: '#18181B',
      secondaryColor: '#C9A24E',
      motto: 'Precision Above All',
      philosophy: 'Positional School',
      reputation: 92,
      budget: 240000,
      coach: {
        name: 'GM Anders Holm',
        nationality: 'Norway',
        specialty: 'Endgame Mastery',
        youthBias: 45,
        transferAggression: 55,
      },
      captainId: null,
      mainLineupIds: [],
      reserveIds: [],
      rivalTeamIds: ['team_apex_tacticians'],
      championships: 0,
      division: 1,
      createdAt: Date.now(),
    },
    {
      id: 'team_apex_tacticians',
      name: 'Apex Tacticians',
      shortCode: 'APX',
      primaryColor: '#991B1B',
      secondaryColor: '#F5F5F0',
      motto: 'Strike First, Calculate Deeper',
      philosophy: 'Tactical Firepower',
      reputation: 90,
      budget: 225000,
      coach: {
        name: 'GM Priya Nair',
        nationality: 'India',
        specialty: 'Tactical Preparation',
        youthBias: 75,
        transferAggression: 70,
      },
      captainId: null,
      mainLineupIds: [],
      reserveIds: [],
      rivalTeamIds: ['team_nordic_crown'],
      championships: 0,
      division: 1,
      createdAt: Date.now(),
    },
    {
      id: 'team_continental_union',
      name: 'Continental Grand Union',
      shortCode: 'CGU',
      primaryColor: '#1E3A5F',
      secondaryColor: '#E2E8F0',
      motto: 'Endurance and Structure',
      philosophy: 'Balanced',
      reputation: 86,
      budget: 205000,
      coach: {
        name: 'IM Lukas Weber',
        nationality: 'Germany',
        specialty: 'Opening Theory',
        youthBias: 55,
        transferAggression: 50,
      },
      captainId: null,
      mainLineupIds: [],
      reserveIds: [],
      rivalTeamIds: ['team_pacific_lightning'],
      championships: 0,
      division: 1,
      createdAt: Date.now(),
    },
    {
      id: 'team_pacific_lightning',
      name: 'Pacific Lightning',
      shortCode: 'PCL',
      primaryColor: '#0F5132',
      secondaryColor: '#FDE68A',
      motto: 'Speed Meets Imagination',
      philosophy: 'Youth Prospects',
      reputation: 84,
      budget: 195000,
      coach: {
        name: 'GM Kenji Watanabe',
        nationality: 'Japan',
        specialty: 'Youth Academy',
        youthBias: 85,
        transferAggression: 65,
      },
      captainId: null,
      mainLineupIds: [],
      reserveIds: [],
      rivalTeamIds: ['team_continental_union'],
      championships: 0,
      division: 1,
      createdAt: Date.now(),
    },
  ];

  const players: AIPlayer[] = coreRoster.map((spec, idx) => {
    const nat = NATIONS[spec.natIdx];
    const p = createAIPlayerFromTemplate({
      id: `pl_core_${idx + 1}`,
      name: spec.name,
      nationality: nat.country,
      flag: nat.flag,
      age: spec.age,
      initialRating: spec.rating,
      potentialRating: spec.pot,
      style: spec.style,
      chessIdentity: spec.identity,
      seed: Math.floor(rng() * 1_000_000) + idx * 17,
    });

    if (spec.teamIdx !== null && teams[spec.teamIdx]) {
      const t = teams[spec.teamIdx];
      p.contract.teamId = t.id;
      p.contract.seasonsRemaining = 3;
      if (t.mainLineupIds.length < 4) {
        t.mainLineupIds.push(p.id);
        if (!t.captainId) {
          t.captainId = p.id;
          p.contract.role = 'Captain';
        } else {
          p.contract.role = 'Main Lineup';
        }
      } else {
        t.reserveIds.push(p.id);
        p.contract.role = 'Reserve';
      }
    }
    return p;
  });

  // Create two ready-to-run inaugural competitions:
  // 1) An 8-player Elite Round Robin Championship
  // 2) A 12-player Open Swiss Rapid Grand Prix
  const top8Ids = [...players]
    .sort((a, b) => b.ratings.classical - a.ratings.classical)
    .slice(0, 8)
    .map((p) => p.id);

  const candidatesTournament = initializeTournamentSchedule(
    {
      id: 'tour_inaugural_world_masters',
      name: 'Inaugural World Masters',
      season: 1,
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
      participantIds: top8Ids,
      withdrawnIds: [],
      disqualifiedIds: [],
      rounds: [],
      currentRound: 1,
      standings: [],
      championId: null,
      runnerUpId: null,
      createdAt: Date.now(),
    },
    players,
    teams
  );

  const teamChampionship = initializeTournamentSchedule(
    {
      id: 'tour_premiership_teams',
      name: 'Premier Club Team League',
      season: 1,
      format: 'Team Championship',
      scope: 'Club League',
      division: 1,
      status: 'In Progress',
      timeControl: STANDARD_TIME_CONTROLS.rapid,
      rules: {
        rounds: 3,
        maxEntrants: 4,
        minRating: 0,
        maxRating: 3500,
        seedingMode: 'Rating',
        tiebreakOrder: ['Head-to-Head', 'Wins'],
        colorBalance: true,
        allowDraws: true,
        boardsPerTeamMatch: 4,
        prizePool: 160000,
        isTeamTournament: true,
      },
      participantIds: teams.map((t) => t.id),
      withdrawnIds: [],
      disqualifiedIds: [],
      rounds: [],
      currentRound: 1,
      standings: [],
      championId: null,
      runnerUpId: null,
      createdAt: Date.now(),
    },
    players,
    teams
  );

  return {
    id: `world_${seed}`,
    name,
    seed,
    season: 1,
    calendarMonth: 1,
    players,
    teams,
    tournaments: [candidatesTournament, teamChampionship],
    games: [],
    press: [
      {
        id: 'press_inaugural_welcome',
        season: 1,
        headline: 'Season 1 Opens Across the Global Chess Federation',
        category: 'Tournament',
        body: 'Twenty-four AI competitors and four Premier clubs take their seats as the Inaugural World Masters and Premier Club Team League begin autonomous play.',
        relatedPlayerIds: top8Ids.slice(0, 3),
        relatedTeamIds: teams.map((t) => t.id),
        createdAt: Date.now(),
      },
    ],
    awards: [],
    challenges: [],
    hallOfFameIds: [],
    activeLiveMatches: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    schemaVersion: 1,
  };
}
