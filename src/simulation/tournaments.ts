import {
  AIPlayer,
  AITeam,
  GameRecord,
  TiebreakCriterion,
  TimeControlCategory,
  Tournament,
  TournamentFormat,
  TournamentPairing,
  TournamentRound,
  TournamentStandingRow,
} from '../types/chess';
import { getPlayerRating } from './ratings';

function computeTeamHeadToHeadScore(
  teamAId: string,
  teamBId: string,
  rounds: TournamentRound[]
): { scoreA: number; scoreB: number } {
  let scoreA = 0;
  let scoreB = 0;

  for (const round of rounds) {
    const matchGroups = new Map<string, TournamentPairing[]>();
    for (const p of round.pairings) {
      if (!p.teamMatchId) continue;
      const teamsMatch =
        (p.whiteTeamId === teamAId && p.blackTeamId === teamBId) ||
        (p.whiteTeamId === teamBId && p.blackTeamId === teamAId);
      if (!teamsMatch) continue;
      const arr = matchGroups.get(p.teamMatchId) ?? [];
      arr.push(p);
      matchGroups.set(p.teamMatchId, arr);
    }

    for (const pairings of matchGroups.values()) {
      if (!pairings.every((pr) => pr.status === 'Completed')) continue;
      let boardA = 0;
      let boardB = 0;
      let counted = 0;
      for (const pr of pairings) {
        if (pr.forfeitWinnerId) {
          counted++;
          if (pr.forfeitWinnerId === teamAId) boardA += 1;
          else if (pr.forfeitWinnerId === teamBId) boardB += 1;
          else if (pr.whiteTeamId === teamAId && pr.forfeitWinnerId === pr.whiteId) boardA += 1;
          else if (pr.blackTeamId === teamAId && pr.forfeitWinnerId === pr.blackId) boardA += 1;
          else if (pr.whiteTeamId === teamBId && pr.forfeitWinnerId === pr.whiteId) boardB += 1;
          else if (pr.blackTeamId === teamBId && pr.forfeitWinnerId === pr.blackId) boardB += 1;
          continue;
        }
        if (pr.result === '*' || pr.isSystemSafetyCapped) continue;
        const aIsWhite = pr.whiteTeamId === teamAId;
        if (pr.result === '1-0') {
          counted++;
          if (aIsWhite) boardA += 1;
          else boardB += 1;
        } else if (pr.result === '0-1') {
          counted++;
          if (aIsWhite) boardB += 1;
          else boardA += 1;
        } else if (pr.result === '1/2-1/2') {
          counted++;
          boardA += 0.5;
          boardB += 0.5;
        }
      }
      if (counted === 0) continue;
      if (boardA > boardB) scoreA += 2;
      else if (boardB > boardA) scoreB += 2;
      else {
        scoreA += 1;
        scoreB += 1;
      }
    }
  }

  return { scoreA, scoreB };
}

export function sortStandings(
  rows: TournamentStandingRow[],
  tiebreakOrder: TiebreakCriterion[],
  games: GameRecord[],
  isTeamTournament = false,
  rounds: TournamentRound[] = []
): TournamentStandingRow[] {
  const sorted = [...rows].sort((a, b) => {
    // Disqualified always at bottom; withdrawn active records stay scored above DQ
    if (a.disqualified && !b.disqualified) return 1;
    if (!a.disqualified && b.disqualified) return -1;

    if (b.points !== a.points) return b.points - a.points;

    if ((b.boardPoints ?? 0) !== (a.boardPoints ?? 0)) {
      return (b.boardPoints ?? 0) - (a.boardPoints ?? 0);
    }

    for (const tb of tiebreakOrder) {
      if (tb === 'Buchholz' && b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
      if (tb === 'Sonneborn-Berger' && b.sonnebornBerger !== a.sonnebornBerger) {
        return b.sonnebornBerger - a.sonnebornBerger;
      }
      if (tb === 'Wins' && b.wins !== a.wins) return b.wins - a.wins;
      if (tb === 'Black Games' && b.blackGames !== a.blackGames) return b.blackGames - a.blackGames;
      if (tb === 'Rating Performance' && b.performanceRating !== a.performanceRating) {
        return b.performanceRating - a.performanceRating;
      }
      if (tb === 'Head-to-Head') {
        if (isTeamTournament) {
          const teamH2h = computeTeamHeadToHeadScore(a.participantId, b.participantId, rounds);
          if (teamH2h.scoreB !== teamH2h.scoreA) return teamH2h.scoreB - teamH2h.scoreA;
        } else {
          let h2hA = 0;
          let h2hB = 0;
          for (const g of games) {
            if (g.result === '*' || g.excludedFromOfficialStats) continue;
            if (g.whiteId === a.participantId && g.blackId === b.participantId) {
              h2hA += g.result === '1-0' ? 1 : g.result === '1/2-1/2' ? 0.5 : 0;
              h2hB += g.result === '0-1' ? 1 : g.result === '1/2-1/2' ? 0.5 : 0;
            } else if (g.whiteId === b.participantId && g.blackId === a.participantId) {
              h2hB += g.result === '1-0' ? 1 : g.result === '1/2-1/2' ? 0.5 : 0;
              h2hA += g.result === '0-1' ? 1 : g.result === '1/2-1/2' ? 0.5 : 0;
            }
          }
          // Also include walkover/forfeit pairings between a and b if no GameRecord
          for (const r of rounds) {
            for (const p of r.pairings) {
              if (p.status !== 'Completed' || p.gameId || !p.forfeitWinnerId) continue;
              const involvesBoth =
                (p.whiteId === a.participantId && p.blackId === b.participantId) ||
                (p.whiteId === b.participantId && p.blackId === a.participantId);
              if (!involvesBoth) continue;
              if (p.forfeitWinnerId === a.participantId) h2hA += 1;
              else if (p.forfeitWinnerId === b.participantId) h2hB += 1;
            }
          }
          if (h2hB !== h2hA) return h2hB - h2hA;
        }
      }
    }

    return b.wins - a.wins;
  });

  return sorted.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export function computeTournamentStandings(
  tournament: Tournament,
  players: AIPlayer[],
  _teams: AITeam[],
  allGames: GameRecord[]
): TournamentStandingRow[] {
  const tGames = allGames.filter(
    (g) => g.tournamentId === tournament.id && g.result !== '*' && !g.excludedFromOfficialStats
  );
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const isTeam = tournament.rules.isTeamTournament;

  const map = new Map<string, TournamentStandingRow>();
  for (const id of tournament.participantIds) {
    map.set(id, {
      participantId: id,
      rank: 1,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      boardPoints: isTeam ? 0 : undefined,
      buchholz: 0,
      sonnebornBerger: 0,
      headToHeadScore: 0,
      performanceRating: 0,
      whiteGames: 0,
      blackGames: 0,
      withdrawn: tournament.withdrawnIds.includes(id),
      disqualified: tournament.disqualifiedIds.includes(id),
    });
  }

  if (isTeam) {
    for (const round of tournament.rounds) {
      const matchGroups = new Map<string, TournamentPairing[]>();
      for (const p of round.pairings) {
        if (!p.teamMatchId) continue;
        const arr = matchGroups.get(p.teamMatchId) ?? [];
        arr.push(p);
        matchGroups.set(p.teamMatchId, arr);
      }

      for (const pairings of matchGroups.values()) {
        const first = pairings[0];
        const tA = first.whiteTeamId;
        const tB = first.blackTeamId;
        if (!tA || !tB) continue;
        const rowA = map.get(tA);
        const rowB = map.get(tB);
        if (!rowA || !rowB) continue;

        const allDone = pairings.every((pr) => pr.status === 'Completed');
        if (!allDone) continue;

        let scoreA = 0;
        let scoreB = 0;
        let officialBoards = 0;
        for (const pr of pairings) {
          if (pr.forfeitWinnerId) {
            if (pr.forfeitWinnerId === tA || (pr.whiteTeamId === tA && pr.forfeitWinnerId === pr.whiteId) || (pr.blackTeamId === tA && pr.forfeitWinnerId === pr.blackId)) {
              officialBoards++;
              scoreA += 1;
            } else if (pr.forfeitWinnerId === tB || (pr.whiteTeamId === tB && pr.forfeitWinnerId === pr.whiteId) || (pr.blackTeamId === tB && pr.forfeitWinnerId === pr.blackId)) {
              officialBoards++;
              scoreB += 1;
            }
            continue;
          }
          if (pr.result === '*' || pr.isSystemSafetyCapped) continue;
          const isAWhite = pr.whiteTeamId === tA;
          if (pr.result === '1-0') {
            officialBoards++;
            if (isAWhite) scoreA += 1;
            else scoreB += 1;
          } else if (pr.result === '0-1') {
            officialBoards++;
            if (isAWhite) scoreB += 1;
            else scoreA += 1;
          } else if (pr.result === '1/2-1/2') {
            officialBoards++;
            scoreA += 0.5;
            scoreB += 0.5;
          }
        }
        if (officialBoards === 0) continue;

        rowA.played += 1;
        rowB.played += 1;
        rowA.boardPoints = (rowA.boardPoints ?? 0) + scoreA;
        rowB.boardPoints = (rowB.boardPoints ?? 0) + scoreB;

        if (scoreA > scoreB) {
          rowA.wins += 1;
          rowA.points += 2;
          rowB.losses += 1;
        } else if (scoreB > scoreA) {
          rowB.wins += 1;
          rowB.points += 2;
          rowA.losses += 1;
        } else {
          rowA.draws += 1;
          rowB.draws += 1;
          rowA.points += 1;
          rowB.points += 1;
        }
      }
    }

    return sortStandings(
      Array.from(map.values()),
      tournament.rules.tiebreakOrder,
      tGames,
      true,
      tournament.rounds
    );
  }

  // Individual standings: derived strictly from tGames + official BYEs + walkovers/forfeits
  const oppList = new Map<string, Array<{ oppId: string; score: number }>>();
  const oppRatings = new Map<string, number[]>();

  for (const g of tGames) {
    const wRow = map.get(g.whiteId);
    const bRow = map.get(g.blackId);
    if (!wRow || !bRow) continue;

    wRow.played += 1;
    bRow.played += 1;
    wRow.whiteGames += 1;
    bRow.blackGames += 1;

    if (g.result === '1-0') {
      wRow.wins += 1;
      wRow.points += 1;
      bRow.losses += 1;
      oppList.set(g.whiteId, [...(oppList.get(g.whiteId) ?? []), { oppId: g.blackId, score: 1 }]);
      oppList.set(g.blackId, [...(oppList.get(g.blackId) ?? []), { oppId: g.whiteId, score: 0 }]);
    } else if (g.result === '0-1') {
      bRow.wins += 1;
      bRow.points += 1;
      wRow.losses += 1;
      oppList.set(g.whiteId, [...(oppList.get(g.whiteId) ?? []), { oppId: g.blackId, score: 0 }]);
      oppList.set(g.blackId, [...(oppList.get(g.blackId) ?? []), { oppId: g.whiteId, score: 1 }]);
    } else {
      wRow.draws += 1;
      bRow.draws += 1;
      wRow.points += 0.5;
      bRow.points += 0.5;
      oppList.set(g.whiteId, [...(oppList.get(g.whiteId) ?? []), { oppId: g.blackId, score: 0.5 }]);
      oppList.set(g.blackId, [...(oppList.get(g.blackId) ?? []), { oppId: g.whiteId, score: 0.5 }]);
    }

    oppRatings.set(g.whiteId, [...(oppRatings.get(g.whiteId) ?? []), g.blackRatingBefore]);
    oppRatings.set(g.blackId, [...(oppRatings.get(g.blackId) ?? []), g.whiteRatingBefore]);
  }

  for (const r of tournament.rounds) {
    for (const p of r.pairings) {
      if (p.status !== 'Completed') continue;
      if (p.byeWinnerId) {
        const row = map.get(p.byeWinnerId);
        if (row) {
          row.points += 1;
          row.wins += 1;
          row.played += 1;
        }
      } else if (!p.gameId && p.forfeitWinnerId) {
        const winRow = map.get(p.forfeitWinnerId);
        const loserId = p.forfeitWinnerId === p.whiteId ? p.blackId : p.whiteId;
        const loseRow = map.get(loserId);
        if (winRow) {
          winRow.points += 1;
          winRow.wins += 1;
          winRow.played += 1;
        }
        if (loseRow) {
          loseRow.losses += 1;
          loseRow.played += 1;
        }
      }
    }
  }

  for (const [pid, row] of map.entries()) {
    const opps = oppList.get(pid) ?? [];
    let buch = 0;
    let sb = 0;
    for (const o of opps) {
      const oppScore = map.get(o.oppId)?.points ?? 0;
      buch += oppScore;
      sb += oppScore * o.score;
    }
    row.buchholz = Number(buch.toFixed(2));
    row.sonnebornBerger = Number(sb.toFixed(2));

    const rats = oppRatings.get(pid) ?? [];
    if (rats.length > 0) {
      const avgOpp = rats.reduce((a, b) => a + b, 0) / rats.length;
      const pct = Math.max(0.05, Math.min(0.95, row.points / Math.max(1, row.played)));
      const dp = -400 * Math.log10(1 / pct - 1);
      row.performanceRating = Math.round(avgOpp + dp);
    } else {
      const pl = playerMap.get(pid);
      row.performanceRating = pl ? getPlayerRating(pl, tournament.timeControl.category) : 1500;
    }
  }

  return sortStandings(
    Array.from(map.values()),
    tournament.rules.tiebreakOrder,
    tGames,
    false,
    tournament.rounds
  );
}

export function validateTeamRostersForTournament(
  teamIds: string[],
  teams: AITeam[],
  players: AIPlayer[],
  boardsPerMatch: number
): {
  ok: boolean;
  shortTeams: Array<{ teamId: string; teamName: string; activeCount: number }>;
} {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const shortTeams: Array<{ teamId: string; teamName: string; activeCount: number }> = [];

  for (const tid of teamIds) {
    const team = teamMap.get(tid);
    if (!team) {
      shortTeams.push({ teamId: tid, teamName: tid, activeCount: 0 });
      continue;
    }
    const activeIds = new Set(
      [...team.mainLineupIds, ...team.reserveIds].filter((id) => {
        const p = playerMap.get(id);
        return Boolean(p && !p.retired);
      })
    );
    if (activeIds.size < boardsPerMatch) {
      shortTeams.push({ teamId: team.id, teamName: team.name, activeCount: activeIds.size });
    }
  }

  return { ok: shortTeams.length === 0, shortTeams };
}

function seedParticipants(
  participantIds: string[],
  players: AIPlayer[],
  teams: AITeam[],
  category: TimeControlCategory,
  seedingMode: Tournament['rules']['seedingMode'],
  isTeam: boolean
): string[] {
  const list = [...participantIds];
  if (seedingMode === 'Random') {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  return list.sort((a, b) => {
    if (isTeam) {
      const tA = teamMap.get(a);
      const tB = teamMap.get(b);
      const avgA = tA
        ? tA.mainLineupIds.reduce((s, id) => s + (playerMap.get(id)?.ratings.classical ?? 1500), 0) /
          Math.max(1, tA.mainLineupIds.length)
        : 1500;
      const avgB = tB
        ? tB.mainLineupIds.reduce((s, id) => s + (playerMap.get(id)?.ratings.classical ?? 1500), 0) /
          Math.max(1, tB.mainLineupIds.length)
        : 1500;
      return avgB - avgA;
    }
    const pA = playerMap.get(a);
    const pB = playerMap.get(b);
    if (seedingMode === 'Season Points') {
      const sA = (pA?.titles.length ?? 0) * 100 + (pA ? getPlayerRating(pA, category) : 1500);
      const sB = (pB?.titles.length ?? 0) * 100 + (pB ? getPlayerRating(pB, category) : 1500);
      return sB - sA;
    }
    const rA = pA ? getPlayerRating(pA, category) : 1500;
    const rB = pB ? getPlayerRating(pB, category) : 1500;
    return rB - rA;
  });
}

function generateRoundRobinSchedule(
  ids: string[],
  doubleRoundRobin: boolean,
  tournamentId: string
): TournamentRound[] {
  const list = [...ids];
  if (list.length % 2 === 1) list.push('BYE');
  const n = list.length;
  const totalRounds = n - 1;
  const rounds: TournamentRound[] = [];

  const rot = list.slice(1);
  const fixed = list[0];

  for (let r = 0; r < totalRounds; r++) {
    const roundArr = [fixed, ...rot];
    const pairings: TournamentPairing[] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = roundArr[i];
      const b = roundArr[n - 1 - i];
      const swap = (r + i) % 2 === 1;
      const whiteId = swap ? b : a;
      const blackId = swap ? a : b;
      const isBye = whiteId === 'BYE' || blackId === 'BYE';
      const winner = whiteId === 'BYE' ? blackId : blackId === 'BYE' ? whiteId : undefined;

      pairings.push({
        id: `${tournamentId}_r${r + 1}_b${i + 1}`,
        roundNumber: r + 1,
        boardNumber: i + 1,
        whiteId,
        blackId,
        status: isBye ? 'Completed' : 'Pending',
        byeWinnerId: winner,
      });
    }

    rounds.push({
      roundNumber: r + 1,
      name: `Round ${r + 1}`,
      pairings,
      completed: pairings.every((p) => p.status === 'Completed'),
    });

    const last = rot.pop()!;
    rot.unshift(last);
  }

  if (doubleRoundRobin) {
    const leg1Count = rounds.length;
    for (let r = 0; r < leg1Count; r++) {
      const src = rounds[r];
      const rNum = leg1Count + r + 1;
      const pairings: TournamentPairing[] = src.pairings.map((p, idx) => {
        const isBye = p.whiteId === 'BYE' || p.blackId === 'BYE';
        const winner = p.whiteId === 'BYE' ? p.blackId : p.blackId === 'BYE' ? p.whiteId : undefined;
        return {
          id: `${tournamentId}_r${rNum}_b${idx + 1}`,
          roundNumber: rNum,
          boardNumber: idx + 1,
          whiteId: p.blackId,
          blackId: p.whiteId,
          status: isBye ? 'Completed' : 'Pending',
          byeWinnerId: winner,
        };
      });
      rounds.push({
        roundNumber: rNum,
        name: `Round ${rNum}`,
        pairings,
        completed: pairings.every((p) => p.status === 'Completed'),
      });
    }
  }

  return rounds;
}

function generateTeamRoundRobinSchedule(
  teamIds: string[],
  teams: AITeam[],
  players: AIPlayer[],
  boardsPerMatch: number,
  tournamentId: string,
  maxRounds?: number
): TournamentRound[] {
  const baseRounds = generateRoundRobinSchedule(teamIds, false, `${tournamentId}_team`);
  const sliced = maxRounds ? baseRounds.slice(0, maxRounds) : baseRounds;
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const playerMap = new Map(players.map((p) => [p.id, p]));

  return sliced.map((r) => {
    const boardPairings: TournamentPairing[] = [];
    let globalBoard = 1;

    for (const match of r.pairings) {
      if (match.whiteId === 'BYE' || match.blackId === 'BYE') continue;
      const teamA = teamMap.get(match.whiteId);
      const teamB = teamMap.get(match.blackId);
      if (!teamA || !teamB) continue;

      const lineupA = Array.from(
        new Set(
          [...teamA.mainLineupIds, ...teamA.reserveIds].filter((id) => {
            const p = playerMap.get(id);
            return Boolean(p && !p.retired);
          })
        )
      ).slice(0, boardsPerMatch);

      const lineupB = Array.from(
        new Set(
          [...teamB.mainLineupIds, ...teamB.reserveIds].filter((id) => {
            const p = playerMap.get(id);
            return Boolean(p && !p.retired);
          })
        )
      ).slice(0, boardsPerMatch);

      const teamMatchId = `${tournamentId}_tm_r${r.roundNumber}_${teamA.id}_${teamB.id}`;

      for (let b = 0; b < boardsPerMatch; b++) {
        const aPlayer = lineupA[b];
        const bPlayer = lineupB[b];
        const aIsWhite = b % 2 === 0;

        if (aPlayer && bPlayer) {
          boardPairings.push({
            id: `${teamMatchId}_b${b + 1}`,
            roundNumber: r.roundNumber,
            boardNumber: globalBoard++,
            whiteId: aIsWhite ? aPlayer : bPlayer,
            blackId: aIsWhite ? bPlayer : aPlayer,
            whiteTeamId: aIsWhite ? teamA.id : teamB.id,
            blackTeamId: aIsWhite ? teamB.id : teamA.id,
            teamMatchId,
            status: 'Pending',
          });
        } else if (aPlayer || bPlayer) {
          // Explicit short-lineup board forfeit
          const winnerPlayerId = aPlayer ?? bPlayer!;
          const forfeitWinnerIsA = Boolean(aPlayer);
          const whiteTeamId = aIsWhite ? teamA.id : teamB.id;
          const blackTeamId = aIsWhite ? teamB.id : teamA.id;
          const whiteId = aIsWhite ? aPlayer ?? 'FORFEIT' : bPlayer ?? 'FORFEIT';
          const blackId = aIsWhite ? bPlayer ?? 'FORFEIT' : aPlayer ?? 'FORFEIT';
          const whiteWon =
            (forfeitWinnerIsA && aIsWhite) || (!forfeitWinnerIsA && !aIsWhite);

          boardPairings.push({
            id: `${teamMatchId}_b${b + 1}`,
            roundNumber: r.roundNumber,
            boardNumber: globalBoard++,
            whiteId,
            blackId,
            whiteTeamId,
            blackTeamId,
            teamMatchId,
            status: 'Completed',
            forfeitWinnerId: winnerPlayerId,
            result: whiteWon ? '1-0' : '0-1',
          });
        } else {
          boardPairings.push({
            id: `${teamMatchId}_b${b + 1}`,
            roundNumber: r.roundNumber,
            boardNumber: globalBoard++,
            whiteId: 'FORFEIT',
            blackId: 'FORFEIT',
            whiteTeamId: aIsWhite ? teamA.id : teamB.id,
            blackTeamId: aIsWhite ? teamB.id : teamA.id,
            teamMatchId,
            status: 'Completed',
            result: '*',
          });
        }
      }
    }

    return {
      roundNumber: r.roundNumber,
      name: `Matchday ${r.roundNumber}`,
      pairings: boardPairings,
      completed: boardPairings.every((p) => p.status === 'Completed'),
    };
  });
}

export function generateNextSwissRound(
  tournament: Tournament,
  _players: AIPlayer[],
  standings: TournamentStandingRow[]
): TournamentRound {
  const nextRoundNum = tournament.rounds.length + 1;
  const activeIds = standings
    .filter((s) => !s.withdrawn && !s.disqualified)
    .map((s) => s.participantId);

  const playedPairs = new Set<string>();
  const byeHistory = new Set<string>();
  const colorBalance = new Map<string, number>();
  const lastColor = new Map<string, 'w' | 'b'>();

  for (const r of tournament.rounds) {
    for (const p of r.pairings) {
      if (p.byeWinnerId) {
        byeHistory.add(p.byeWinnerId);
        continue;
      }
      if (p.whiteId !== 'BYE' && p.blackId !== 'BYE' && p.whiteId !== 'FORFEIT' && p.blackId !== 'FORFEIT') {
        const key = [p.whiteId, p.blackId].sort().join('::');
        playedPairs.add(key);
        colorBalance.set(p.whiteId, (colorBalance.get(p.whiteId) ?? 0) + 1);
        colorBalance.set(p.blackId, (colorBalance.get(p.blackId) ?? 0) - 1);
        lastColor.set(p.whiteId, 'w');
        lastColor.set(p.blackId, 'b');
      }
    }
  }

  const pairings: TournamentPairing[] = [];
  const pool = [...activeIds];

  if (pool.length % 2 === 1) {
    let byeIdx = pool.length - 1;
    for (let i = pool.length - 1; i >= 0; i--) {
      if (!byeHistory.has(pool[i])) {
        byeIdx = i;
        break;
      }
    }
    const byePlayerId = pool.splice(byeIdx, 1)[0];
    pairings.push({
      id: `${tournament.id}_r${nextRoundNum}_bye`,
      roundNumber: nextRoundNum,
      boardNumber: Math.ceil(activeIds.length / 2),
      whiteId: byePlayerId,
      blackId: 'BYE',
      status: 'Completed',
      byeWinnerId: byePlayerId,
    });
  }

  const paired = new Set<string>();
  let board = 1;

  for (let i = 0; i < pool.length; i++) {
    const p1 = pool[i];
    if (paired.has(p1)) continue;

    let chosenIdx = -1;
    for (let j = i + 1; j < pool.length; j++) {
      const p2 = pool[j];
      if (paired.has(p2)) continue;
      const key = [p1, p2].sort().join('::');
      if (!playedPairs.has(key)) {
        chosenIdx = j;
        break;
      }
    }

    if (chosenIdx === -1) {
      for (let j = i + 1; j < pool.length; j++) {
        if (!paired.has(pool[j])) {
          chosenIdx = j;
          break;
        }
      }
    }

    if (chosenIdx === -1) break;
    const p2 = pool[chosenIdx];
    paired.add(p1);
    paired.add(p2);

    const bal1 = colorBalance.get(p1) ?? 0;
    const bal2 = colorBalance.get(p2) ?? 0;
    let p1White = true;
    if (tournament.rules.colorBalance) {
      if (bal1 > bal2) p1White = false;
      else if (bal2 > bal1) p1White = true;
      else if (lastColor.get(p1) === 'w' && lastColor.get(p2) !== 'w') p1White = false;
      else if (lastColor.get(p2) === 'w' && lastColor.get(p1) !== 'w') p1White = true;
      else p1White = (board + nextRoundNum) % 2 === 0;
    }

    pairings.push({
      id: `${tournament.id}_r${nextRoundNum}_b${board}`,
      roundNumber: nextRoundNum,
      boardNumber: board,
      whiteId: p1White ? p1 : p2,
      blackId: p1White ? p2 : p1,
      status: 'Pending',
    });
    board++;
  }

  pairings.sort((a, b) => a.boardNumber - b.boardNumber);

  return {
    roundNumber: nextRoundNum,
    name: `Round ${nextRoundNum}`,
    pairings,
    completed: pairings.every((p) => p.status === 'Completed'),
  };
}

function generateKnockoutRound(
  seededIds: string[],
  roundNumber: number,
  roundName: string,
  tournamentId: string,
  bracketSide: 'Winners' | 'Losers' | 'Grand Final' = 'Winners'
): TournamentRound {
  const pairings: TournamentPairing[] = [];
  const count = seededIds.length;
  let pow2 = 2;
  while (pow2 < count) pow2 *= 2;
  const padded = [...seededIds];
  while (padded.length < pow2) padded.push('BYE');

  const pairs = pow2 / 2;
  for (let i = 0; i < pairs; i++) {
    const a = padded[i];
    const b = padded[pow2 - 1 - i];
    const isBye = a === 'BYE' || b === 'BYE';
    const winner = a === 'BYE' ? b : b === 'BYE' ? a : undefined;

    pairings.push({
      id: `${tournamentId}_ko_r${roundNumber}_s${i + 1}`,
      roundNumber,
      boardNumber: i + 1,
      whiteId: a,
      blackId: b,
      bracketSide,
      bracketSlot: i + 1,
      status: isBye ? 'Completed' : 'Pending',
      byeWinnerId: winner,
    });
  }

  return {
    roundNumber,
    name: roundName,
    pairings,
    completed: pairings.every((p) => p.status === 'Completed'),
  };
}

function pairBracketPool(
  poolIds: string[],
  roundNumber: number,
  startingBoard: number,
  tournamentId: string,
  bracketSide: 'Winners' | 'Losers' | 'Grand Final',
  priorByes: Set<string>,
  playedPairs: Set<string>
): TournamentPairing[] {
  const pool = [...poolIds];
  const pairings: TournamentPairing[] = [];
  let board = startingBoard;

  // If odd count, highest-seeded participant who hasn't received a bracket BYE gets a BYE (or top seed fallback)
  if (pool.length % 2 === 1) {
    let byeIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      if (!priorByes.has(pool[i])) {
        byeIdx = i;
        break;
      }
    }
    const byePid = pool.splice(byeIdx, 1)[0];
    pairings.push({
      id: `${tournamentId}_de_r${roundNumber}_${bracketSide[0]}_bye`,
      roundNumber,
      boardNumber: board++,
      whiteId: byePid,
      blackId: 'BYE',
      bracketSide,
      bracketSlot: board,
      status: 'Completed',
      byeWinnerId: byePid,
    });
  }

  const used = new Set<string>();
  for (let i = 0; i < pool.length; i++) {
    const a = pool[i];
    if (used.has(a)) continue;

    // Seeded high-vs-low pairing avoiding recent repeat opponents when possible
    let bestJ = -1;
    for (let j = pool.length - 1; j > i; j--) {
      const cand = pool[j];
      if (used.has(cand)) continue;
      if (!playedPairs.has([a, cand].sort().join('::'))) {
        bestJ = j;
        break;
      }
    }
    if (bestJ === -1) {
      for (let j = pool.length - 1; j > i; j--) {
        if (!used.has(pool[j])) {
          bestJ = j;
          break;
        }
      }
    }
    if (bestJ === -1) break;
    const b = pool[bestJ];
    used.add(a);
    used.add(b);

    const swap = (roundNumber + board) % 2 === 1;
    pairings.push({
      id: `${tournamentId}_de_r${roundNumber}_${bracketSide[0]}_${board}`,
      roundNumber,
      boardNumber: board,
      whiteId: swap ? b : a,
      blackId: swap ? a : b,
      bracketSide,
      bracketSlot: board,
      status: 'Pending',
    });
    board++;
  }

  return pairings;
}

export function initializeTournamentSchedule(
  tournament: Tournament,
  players: AIPlayer[],
  teams: AITeam[]
): Tournament {
  const effectiveSeeding: Tournament['rules']['seedingMode'] =
    tournament.format === 'Knockout Cup' && tournament.rules.seedingMode === 'Rating'
      ? 'Random'
      : tournament.rules.seedingMode;

  const seeded = seedParticipants(
    tournament.participantIds,
    players,
    teams,
    tournament.timeControl.category,
    effectiveSeeding,
    tournament.rules.isTeamTournament
  );

  let rounds: TournamentRound[] = [];
  let stage: Tournament['stage'] = 'Main';
  let effectiveRounds = tournament.rules.rounds;

  const fmt: TournamentFormat = tournament.format;

  if (fmt === 'Round Robin' || fmt === 'Invitational' || fmt === 'League Championship') {
    rounds = generateRoundRobinSchedule(seeded, fmt === 'League Championship', tournament.id);
    effectiveRounds = rounds.length;
  } else if (fmt === 'Double Round Robin') {
    rounds = generateRoundRobinSchedule(seeded, true, tournament.id);
    effectiveRounds = rounds.length;
  } else if (fmt === 'Team Championship') {
    rounds = generateTeamRoundRobinSchedule(
      seeded,
      teams,
      players,
      tournament.rules.boardsPerTeamMatch || 4,
      tournament.id,
      tournament.rules.rounds
    );
    effectiveRounds = rounds.length;
  } else if (fmt === 'Single Elimination' || fmt === 'Knockout Cup') {
    const label = seeded.length <= 2 ? 'Final' : seeded.length <= 4 ? 'Semifinals' : 'Round of ' + seeded.length;
    rounds = [generateKnockoutRound(seeded, 1, label, tournament.id, 'Winners')];
    effectiveRounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, seeded.length))));
  } else if (fmt === 'Double Elimination') {
    rounds = [generateKnockoutRound(seeded, 1, 'Winners Round 1', tournament.id, 'Winners')];
    const baseDepth = Math.max(1, Math.ceil(Math.log2(Math.max(2, seeded.length))));
    effectiveRounds = Math.max(2, baseDepth * 2 + 1);
  } else if (fmt === 'Multi-Stage') {
    stage = 'Group Stage';
    const initialRows: TournamentStandingRow[] = seeded.map((id, i) => ({
      participantId: id,
      rank: i + 1,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      buchholz: 0,
      sonnebornBerger: 0,
      headToHeadScore: 0,
      performanceRating: 1500,
      whiteGames: 0,
      blackGames: 0,
    }));
    rounds = [generateNextSwissRound({ ...tournament, participantIds: seeded, rounds: [] }, players, initialRows)];
  } else {
    const initialRows: TournamentStandingRow[] = seeded.map((id, i) => ({
      participantId: id,
      rank: i + 1,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      buchholz: 0,
      sonnebornBerger: 0,
      headToHeadScore: 0,
      performanceRating: 1500,
      whiteGames: 0,
      blackGames: 0,
    }));
    rounds = [generateNextSwissRound({ ...tournament, participantIds: seeded, rounds: [] }, players, initialRows)];
  }

  const initialized: Tournament = {
    ...tournament,
    participantIds: seeded,
    rules: {
      ...tournament.rules,
      rounds: effectiveRounds,
    },
    rounds,
    currentRound: 1,
    stage,
    status: 'In Progress',
  };

  return advanceTournamentIfRoundComplete(initialized, players, teams, []);
}

export interface TournamentSchedulePreview {
  seededIds: string[];
  estimatedRounds: number;
  round1Name: string;
  round1Pairings: Array<{ whiteId: string; blackId: string; isBye: boolean }>;
  note: string;
}

export function buildTournamentSchedulePreview(
  input: {
    format: TournamentFormat;
    timeControlCategory: TimeControlCategory;
    rounds: number;
    participantIds: string[];
    isTeamTournament: boolean;
    seedingMode: Tournament['rules']['seedingMode'];
    colorBalance: boolean;
    boardsPerTeamMatch: number;
    multiStageQualifiersPerGroup?: number;
  },
  players: AIPlayer[],
  teams: AITeam[]
): TournamentSchedulePreview {
  const dummy: Tournament = {
    id: 'preview_tmp',
    name: 'Preview',
    season: 1,
    format: input.format,
    scope: 'World Championship',
    division: 1,
    status: 'Scheduled',
    timeControl: {
      category: input.timeControlCategory,
      initialSeconds: 900,
      incrementSeconds: 10,
      label: 'Preview',
    },
    rules: {
      rounds: Math.max(1, input.rounds),
      maxEntrants: input.participantIds.length,
      minRating: 0,
      maxRating: 4000,
      seedingMode: input.seedingMode,
      tiebreakOrder: ['Buchholz', 'Sonneborn-Berger', 'Head-to-Head', 'Wins'],
      colorBalance: input.colorBalance,
      allowDraws: true,
      boardsPerTeamMatch: input.boardsPerTeamMatch,
      multiStageQualifiersPerGroup: input.multiStageQualifiersPerGroup,
      prizePool: 0,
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
    createdAt: 0,
  };

  if (input.participantIds.length < 2) {
    return {
      seededIds: input.participantIds,
      estimatedRounds: 0,
      round1Name: 'Round 1',
      round1Pairings: [],
      note: 'Select at least 2 participants to preview schedule.',
    };
  }

  // Deterministic preview: preserve Rating/Season Points ordering, list participant order for Random without shuffling unpredictably on each keystroke
  const effectiveSeeding =
    input.seedingMode === 'Random' ? 'Rating' : input.seedingMode;
  const scheduled = initializeTournamentSchedule(
    { ...dummy, rules: { ...dummy.rules, seedingMode: effectiveSeeding } },
    players,
    teams
  );
  const r1 = scheduled.rounds[0];
  const teamNote =
    input.format === 'Team Championship'
      ? `${scheduled.rules.rounds} team matchday(s), ${input.boardsPerTeamMatch} boards each.`
      : input.format === 'Multi-Stage'
      ? `Swiss group stage (${Math.max(2, Math.min(input.rounds - 2, 3))} rds) -> Top ${Math.max(
          2,
          Math.min(input.multiStageQualifiersPerGroup ?? 4, input.participantIds.length)
        )} Knockout.`
      : input.format === 'Double Elimination'
      ? 'Winners & Losers brackets + Grand Final (with Reset if needed).'
      : `${scheduled.rules.rounds} round(s) · ${input.seedingMode} seeding${
          input.colorBalance ? ' · color-balanced' : ''
        }.`;

  return {
    seededIds: scheduled.participantIds,
    estimatedRounds: scheduled.rules.rounds,
    round1Name: r1?.name ?? 'Round 1',
    round1Pairings: (r1?.pairings ?? []).slice(0, 12).map((p) => ({
      whiteId: p.whiteId,
      blackId: p.blackId,
      isBye: Boolean(p.byeWinnerId),
    })),
    note:
      input.seedingMode === 'Random'
        ? `${teamNote} Random draw shuffles seed slots on launch.`
        : teamNote,
  };
}

function getPairingWinnerAndLoser(
  p: TournamentPairing,
  players: AIPlayer[]
): { winnerId: string | null; loserId: string | null } {
  if (p.byeWinnerId) {
    return { winnerId: p.byeWinnerId, loserId: null };
  }
  if (p.forfeitWinnerId) {
    const other = p.forfeitWinnerId === p.whiteId ? p.blackId : p.whiteId;
    return {
      winnerId: p.forfeitWinnerId,
      loserId: other === 'BYE' || other === 'FORFEIT' ? null : other,
    };
  }
  if (!p.result) return { winnerId: null, loserId: null };
  if (p.result === '1-0') return { winnerId: p.whiteId, loserId: p.blackId };
  if (p.result === '0-1') return { winnerId: p.blackId, loserId: p.whiteId };

  // Deterministic tiebreak on draw or '*' safety cap: higher rating advances
  const w = players.find((pl) => pl.id === p.whiteId);
  const b = players.find((pl) => pl.id === p.blackId);
  const wWins = (w?.ratings.classical ?? 1500) >= (b?.ratings.classical ?? 1500);
  return {
    winnerId: wWins ? p.whiteId : p.blackId,
    loserId: wWins ? p.blackId : p.whiteId,
  };
}

function getPairingWinnerId(p: TournamentPairing, players: AIPlayer[]): string | null {
  return getPairingWinnerAndLoser(p, players).winnerId;
}

export function applyWithdrawalOrDisqualification(
  tournament: Tournament,
  participantId: string,
  mode: 'withdraw' | 'disqualify',
  players: AIPlayer[],
  teams: AITeam[],
  allGames: GameRecord[]
): { tournament: Tournament; cancelledPairingIds: string[] } {
  const nextWithdrawn =
    mode === 'withdraw'
      ? Array.from(new Set([...tournament.withdrawnIds, participantId]))
      : tournament.withdrawnIds;
  const nextDisqualified =
    mode === 'disqualify'
      ? Array.from(new Set([...tournament.disqualifiedIds, participantId]))
      : tournament.disqualifiedIds;
  const inactiveSet = new Set([...nextWithdrawn, ...nextDisqualified]);
  const cancelledPairingIds: string[] = [];

  const nextRounds = tournament.rounds.map((r) => {
    const nextPairings = r.pairings.map((p) => {
      if (p.status === 'Completed') return p;
      const isTeam = tournament.rules.isTeamTournament;
      const matchesSideA = isTeam ? p.whiteTeamId === participantId : p.whiteId === participantId;
      const matchesSideB = isTeam ? p.blackTeamId === participantId : p.blackId === participantId;
      if (!matchesSideA && !matchesSideB) return p;

      if (p.status === 'Live') {
        cancelledPairingIds.push(p.id);
      }

      const oppId = matchesSideA ? (isTeam ? p.blackTeamId : p.blackId) : (isTeam ? p.whiteTeamId : p.whiteId);
      const oppPlayerId = matchesSideA ? p.blackId : p.whiteId;
      if (!oppId || oppId === 'BYE' || oppId === 'FORFEIT' || inactiveSet.has(oppId)) {
        return {
          ...p,
          status: 'Completed' as const,
          result: '*' as const,
        };
      }

      const winnerId = isTeam ? oppPlayerId : oppId;
      const result: '1-0' | '0-1' = matchesSideA ? '0-1' : '1-0';
      return {
        ...p,
        status: 'Completed' as const,
        forfeitWinnerId: winnerId,
        result,
      };
    });

    return {
      ...r,
      pairings: nextPairings,
      completed: nextPairings.every((p) => p.status === 'Completed'),
    };
  });

  const updated: Tournament = {
    ...tournament,
    withdrawnIds: nextWithdrawn,
    disqualifiedIds: nextDisqualified,
    rounds: nextRounds,
  };

  return {
    tournament: advanceTournamentIfRoundComplete(updated, players, teams, allGames),
    cancelledPairingIds,
  };
}

export function advanceTournamentIfRoundComplete(
  tournament: Tournament,
  players: AIPlayer[],
  teams: AITeam[],
  allGames: GameRecord[]
): Tournament {
  let state = tournament;
  for (let pass = 0; pass < 20; pass++) {
    const advanced = advanceSingleRoundStep(state, players, teams, allGames);
    if (
      advanced.status === 'Completed' ||
      (advanced.currentRound === state.currentRound &&
        advanced.rounds.length === state.rounds.length &&
        !advanced.rounds[advanced.currentRound - 1]?.completed)
    ) {
      return advanced;
    }
    state = advanced;
  }
  return state;
}

function advanceSingleRoundStep(
  tournament: Tournament,
  players: AIPlayer[],
  teams: AITeam[],
  allGames: GameRecord[]
): Tournament {
  const standings = computeTournamentStandings(tournament, players, teams, allGames);
  const rounds = tournament.rounds.map((r) => ({
    ...r,
    completed: r.pairings.every((p) => p.status === 'Completed'),
  }));

  const activeRound = rounds[tournament.currentRound - 1] ?? rounds[rounds.length - 1];
  const currentR = activeRound;
  if (!currentR || !currentR.completed) {
    return { ...tournament, rounds, standings };
  }

  const fmt = tournament.format;

  // Fixed-schedule formats: Round Robin, Double RR, League, Invitational, Team Championship
  if (
    fmt === 'Round Robin' ||
    fmt === 'Double Round Robin' ||
    fmt === 'League Championship' ||
    fmt === 'Invitational' ||
    fmt === 'Team Championship'
  ) {
    const nextIdx = rounds.findIndex((r) => !r.completed);
    if (nextIdx === -1 || tournament.currentRound >= tournament.rules.rounds || rounds.every((r) => r.completed)) {
      return finalizeCompletedTournament({ ...tournament, rounds, standings });
    }
    return {
      ...tournament,
      rounds,
      standings,
      currentRound: rounds[nextIdx].roundNumber,
    };
  }

  // Swiss / Grand Prix / Custom
  if (fmt === 'Swiss' || fmt === 'Grand Prix' || fmt === 'Custom') {
    const activeCount = standings.filter((s) => !s.withdrawn && !s.disqualified).length;
    if (rounds.length >= tournament.rules.rounds || activeCount <= 1) {
      return finalizeCompletedTournament({ ...tournament, rounds, standings });
    }
    const nextR = generateNextSwissRound({ ...tournament, rounds }, players, standings);
    return {
      ...tournament,
      rounds: [...rounds, nextR],
      standings,
      currentRound: nextR.roundNumber,
    };
  }

  // Single Elimination / Knockout Cup
  if (fmt === 'Single Elimination' || fmt === 'Knockout Cup') {
    const inactive = new Set([...tournament.withdrawnIds, ...tournament.disqualifiedIds]);
    const winners = currentR.pairings
      .map((p) => getPairingWinnerId(p, players))
      .filter((id): id is string => Boolean(id && id !== 'BYE' && id !== 'FORFEIT' && !inactive.has(id)));
    if (winners.length <= 1) {
      const champ = winners[0] ?? standings[0]?.participantId ?? null;
      const finalPairing = currentR.pairings[0];
      const runnerUp =
        finalPairing && champ
          ? finalPairing.whiteId === champ
            ? finalPairing.blackId
            : finalPairing.whiteId
          : standings[1]?.participantId ?? null;
      return {
        ...tournament,
        rounds,
        standings,
        status: 'Completed',
        championId: champ,
        runnerUpId: runnerUp === 'BYE' || runnerUp === 'FORFEIT' ? null : runnerUp,
        completedAt: Date.now(),
      };
    }
    const nextLabel =
      winners.length === 2 ? 'Final' : winners.length <= 4 ? 'Semifinals' : 'Quarterfinals';
    const nextKo = generateKnockoutRound(
      winners,
      rounds.length + 1,
      nextLabel,
      tournament.id,
      'Winners'
    );
    return {
      ...tournament,
      rounds: [...rounds, nextKo],
      standings,
      currentRound: nextKo.roundNumber,
    };
  }

  // Genuine Double Elimination (Winners Bracket + Losers Bracket + Grand Final + Grand Final Reset)
  if (fmt === 'Double Elimination') {
    const inactive = new Set([...tournament.withdrawnIds, ...tournament.disqualifiedIds]);
    const lossCounts = new Map<string, number>();
    const priorByes = new Set<string>();
    const playedPairs = new Set<string>();
    const gfRounds: TournamentRound[] = [];

    for (const pid of tournament.participantIds) lossCounts.set(pid, 0);

    for (const r of rounds) {
      if (r.pairings.some((p) => p.bracketSide === 'Grand Final')) {
        gfRounds.push(r);
      }
      for (const p of r.pairings) {
        if (p.byeWinnerId) {
          priorByes.add(p.byeWinnerId);
          continue;
        }
        if (p.whiteId !== 'BYE' && p.blackId !== 'BYE' && p.whiteId !== 'FORFEIT' && p.blackId !== 'FORFEIT') {
          playedPairs.add([p.whiteId, p.blackId].sort().join('::'));
        }
        const { loserId } = getPairingWinnerAndLoser(p, players);
        if (loserId && loserId !== 'BYE' && loserId !== 'FORFEIT') {
          lossCounts.set(loserId, (lossCounts.get(loserId) ?? 0) + 1);
        }
      }
    }

    // Check if Grand Final or Grand Final Reset just finished
    if (gfRounds.length > 0) {
      const lastGf = gfRounds[gfRounds.length - 1];
      const gfPairing = lastGf.pairings[0];
      if (gfPairing) {
        const { winnerId, loserId } = getPairingWinnerAndLoser(gfPairing, players);
        // If this was the first Grand Final AND the undefeated WB Champion (now at 1 loss!) just lost, trigger Reset Final
        if (gfRounds.length === 1 && loserId && (lossCounts.get(loserId) ?? 0) === 1 && winnerId && !inactive.has(loserId) && !inactive.has(winnerId)) {
          const nextRoundNum = rounds.length + 1;
          const resetRound: TournamentRound = {
            roundNumber: nextRoundNum,
            name: 'Grand Final Reset',
            pairings: [
              {
                id: `${tournament.id}_de_r${nextRoundNum}_gf_reset`,
                roundNumber: nextRoundNum,
                boardNumber: 1,
                whiteId: gfPairing.blackId,
                blackId: gfPairing.whiteId,
                bracketSide: 'Grand Final',
                bracketSlot: 1,
                status: 'Pending',
              },
            ],
            completed: false,
          };
          return {
            ...tournament,
            rounds: [...rounds, resetRound],
            standings,
            currentRound: nextRoundNum,
          };
        }

        // Otherwise Double Elimination is officially complete!
        const champ = winnerId ?? standings[0]?.participantId ?? null;
        const runnerUp =
          loserId && loserId !== 'BYE' && loserId !== 'FORFEIT'
            ? loserId
            : standings.find((s) => s.participantId !== champ)?.participantId ?? null;
        return {
          ...tournament,
          rounds,
          standings,
          status: 'Completed',
          championId: champ,
          runnerUpId: runnerUp,
          completedAt: Date.now(),
        };
      }
    }

    const activeSet = tournament.participantIds.filter((pid) => !inactive.has(pid));
    const wbPool = activeSet.filter((pid) => (lossCounts.get(pid) ?? 0) === 0);
    const lbPool = activeSet.filter((pid) => (lossCounts.get(pid) ?? 0) === 1);

    const alive = [...wbPool, ...lbPool];
    if (alive.length <= 1) {
      const champ = alive[0] ?? standings[0]?.participantId ?? null;
      const runnerUp = standings.find((s) => s.participantId !== champ)?.participantId ?? null;
      return {
        ...tournament,
        rounds,
        standings,
        status: 'Completed',
        championId: champ,
        runnerUpId: runnerUp,
        completedAt: Date.now(),
      };
    }

    const nextRoundNum = rounds.length + 1;

    // 1 WB Champion + 1 LB Champion -> Grand Final!
    if (wbPool.length === 1 && lbPool.length === 1) {
      const gfRound: TournamentRound = {
        roundNumber: nextRoundNum,
        name: 'Grand Final',
        pairings: [
          {
            id: `${tournament.id}_de_r${nextRoundNum}_gf`,
            roundNumber: nextRoundNum,
            boardNumber: 1,
            whiteId: wbPool[0],
            blackId: lbPool[0],
            bracketSide: 'Grand Final',
            bracketSlot: 1,
            status: 'Pending',
          },
        ],
        completed: false,
      };
      return {
        ...tournament,
        rounds: [...rounds, gfRound],
        standings,
        currentRound: nextRoundNum,
      };
    }

    // Otherwise run WB (when >= 2) and/or LB (when >= 2) concurrently in disjoint bracket pools
    const combinedPairings: TournamentPairing[] = [];
    let nextBoard = 1;
    let hasWb = false;
    let hasLb = false;

    if (wbPool.length >= 2) {
      hasWb = true;
      const wbPairings = pairBracketPool(
        wbPool,
        nextRoundNum,
        nextBoard,
        tournament.id,
        'Winners',
        priorByes,
        playedPairs
      );
      combinedPairings.push(...wbPairings);
      nextBoard += wbPairings.length;
    }

    if (lbPool.length >= 2) {
      hasLb = true;
      const lbPairings = pairBracketPool(
        lbPool,
        nextRoundNum,
        nextBoard,
        tournament.id,
        'Losers',
        priorByes,
        playedPairs
      );
      combinedPairings.push(...lbPairings);
    }

    const roundLabel =
      hasWb && hasLb
        ? `Winners & Losers Rd ${nextRoundNum}`
        : hasWb
        ? wbPool.length === 2
          ? 'Winners Final'
          : `Winners Round ${nextRoundNum}`
        : lbPool.length === 2
        ? 'Losers Final'
        : `Losers Round ${nextRoundNum}`;

    const nextDeRound: TournamentRound = {
      roundNumber: nextRoundNum,
      name: roundLabel,
      pairings: combinedPairings,
      completed: combinedPairings.every((p) => p.status === 'Completed'),
    };

    return {
      ...tournament,
      rounds: [...rounds, nextDeRound],
      standings,
      currentRound: nextRoundNum,
    };
  }

  // Multi-Stage (Swiss Group Stage -> Top Qualifiers Knockout)
  if (fmt === 'Multi-Stage') {
    if (tournament.stage === 'Group Stage') {
      const groupRounds = Math.max(2, Math.min(tournament.rules.rounds - 2, 3));
      const activeStandings = standings.filter((s) => !s.withdrawn && !s.disqualified);
      if (rounds.length < groupRounds && activeStandings.length > 2) {
        const nextR = generateNextSwissRound({ ...tournament, rounds }, players, standings);
        return {
          ...tournament,
          rounds: [...rounds, nextR],
          standings,
          currentRound: nextR.roundNumber,
        };
      }
      const requestedQualifiers = tournament.rules.multiStageQualifiersPerGroup ?? 4;
      const qualCount = Math.max(2, Math.min(requestedQualifiers, activeStandings.length));
      const topQualifiers = activeStandings.slice(0, qualCount).map((s) => s.participantId);
      const semi = generateKnockoutRound(
        topQualifiers,
        rounds.length + 1,
        topQualifiers.length <= 2
          ? 'Final'
          : topQualifiers.length <= 4
          ? 'Knockout Semifinals'
          : `Knockout Round of ${topQualifiers.length}`,
        tournament.id,
        'Winners'
      );
      return {
        ...tournament,
        stage: 'Knockout Stage',
        rounds: [...rounds, semi],
        standings,
        currentRound: semi.roundNumber,
      };
    } else {
      const inactive = new Set([...tournament.withdrawnIds, ...tournament.disqualifiedIds]);
      const winners = currentR.pairings
        .map((p) => getPairingWinnerId(p, players))
        .filter((id): id is string => Boolean(id && id !== 'BYE' && id !== 'FORFEIT' && !inactive.has(id)));
      if (winners.length <= 1) {
        const champ = winners[0] ?? standings[0]?.participantId ?? null;
        const finalPairing = currentR.pairings[0];
        const runnerUp =
          finalPairing && champ
            ? finalPairing.whiteId === champ
              ? finalPairing.blackId
              : finalPairing.whiteId
            : standings[1]?.participantId ?? null;
        return {
          ...tournament,
          rounds,
          standings,
          status: 'Completed',
          championId: champ,
          runnerUpId: runnerUp === 'BYE' || runnerUp === 'FORFEIT' ? null : runnerUp,
          completedAt: Date.now(),
        };
      }
      const nextName =
        winners.length === 2
          ? 'Championship Final'
          : winners.length <= 4
          ? 'Knockout Semifinals'
          : `Knockout Round of ${winners.length}`;
      const finalRound = generateKnockoutRound(
        winners,
        rounds.length + 1,
        nextName,
        tournament.id,
        winners.length === 2 ? 'Grand Final' : 'Winners'
      );
      return {
        ...tournament,
        rounds: [...rounds, finalRound],
        standings,
        currentRound: finalRound.roundNumber,
      };
    }
  }

  return { ...tournament, rounds, standings };
}

function finalizeCompletedTournament(t: Tournament): Tournament {
  return {
    ...t,
    status: 'Completed',
    championId: t.standings[0]?.participantId ?? null,
    runnerUpId: t.standings[1]?.participantId ?? null,
    completedAt: Date.now(),
  };
}
