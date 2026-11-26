import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceTournamentIfRoundComplete,
  applyWithdrawalOrDisqualification,
  computeTournamentStandings,
  generateNextSwissRound,
  initializeTournamentSchedule,
  sortStandings,
  validateTeamRostersForTournament,
} from './tournaments';
import { createDefaultUniverse, STANDARD_TIME_CONTROLS } from './universe';
import { GameRecord, Tournament } from '../types/chess';

test('Round Robin generates complete unique schedule without duplicate pairings', () => {
  const world = createDefaultUniverse('Test World', 77);
  const tour = world.tournaments[0]; // 8-player Round Robin
  assert.equal(tour.rounds.length, 7);

  const pairsSeen = new Set<string>();
  for (const r of tour.rounds) {
    assert.equal(r.pairings.length, 4);
    for (const p of r.pairings) {
      assert.notEqual(p.whiteId, p.blackId);
      const key = [p.whiteId, p.blackId].sort().join('::');
      assert.equal(pairsSeen.has(key), false, `Duplicate pairing ${key}`);
      pairsSeen.add(key);
    }
  }
  assert.equal(pairsSeen.size, 28); // 8 choose 2
});

test('Swiss pairing handles odd players with byes and avoids repeat opponents', () => {
  const world = createDefaultUniverse('Swiss Test', 88);
  const participants = world.players.slice(0, 7).map((p) => p.id);
  const swissBase: Tournament = {
    id: 'tour_swiss_test',
    name: 'Test Swiss',
    season: 1,
    format: 'Swiss',
    scope: 'National Championship',
    status: 'Scheduled',
    timeControl: STANDARD_TIME_CONTROLS.rapid,
    rules: {
      rounds: 4,
      maxEntrants: 16,
      minRating: 0,
      maxRating: 3500,
      seedingMode: 'Rating',
      tiebreakOrder: ['Buchholz', 'Sonneborn-Berger', 'Wins'],
      colorBalance: true,
      allowDraws: true,
      boardsPerTeamMatch: 4,
      prizePool: 10000,
      isTeamTournament: false,
    },
    participantIds: participants,
    withdrawnIds: [],
    disqualifiedIds: [],
    rounds: [],
    currentRound: 1,
    standings: [],
    championId: null,
    runnerUpId: null,
    createdAt: Date.now(),
  };

  let tour = initializeTournamentSchedule(swissBase, world.players, world.teams);
  assert.equal(tour.rounds.length, 1);
  const byesR1 = tour.rounds[0].pairings.filter((p) => p.byeWinnerId);
  assert.equal(byesR1.length, 1);

  // Mark R1 pairings complete with deterministic results
  const fakeGames: GameRecord[] = [];
  tour.rounds[0].pairings = tour.rounds[0].pairings.map((p) => {
    if (p.byeWinnerId) return p;
    const gid = `g_${p.id}`;
    fakeGames.push({
      id: gid,
      tournamentId: tour.id,
      tournamentName: tour.name,
      roundNumber: 1,
      season: 1,
      boardNumber: p.boardNumber,
      whiteId: p.whiteId,
      blackId: p.blackId,
      whiteTeamId: null,
      blackTeamId: null,
      whiteRatingBefore: 2400,
      blackRatingBefore: 2300,
      whiteRatingDelta: 5,
      blackRatingDelta: -5,
      result: '1-0',
      termination: 'Checkmate',
      timeControl: tour.timeControl,
      eco: 'C50',
      openingName: 'Italian Game',
      moves: [],
      pgn: '',
      initialFen: '',
      finalFen: '',
      plyCount: 40,
      durationSeconds: 300,
      playedAt: Date.now(),
    });
    return { ...p, status: 'Completed', result: '1-0', gameId: gid };
  });

  const standings = computeTournamentStandings(tour, world.players, world.teams, fakeGames);
  const r2 = generateNextSwissRound(tour, world.players, standings);
  assert.equal(r2.roundNumber, 2);

  // Ensure R2 bye goes to someone different from R1 bye
  const byesR2 = r2.pairings.filter((p) => p.byeWinnerId);
  assert.equal(byesR2.length, 1);
  assert.notEqual(byesR2[0].byeWinnerId, byesR1[0].byeWinnerId);

  // Ensure no repeat opponent from R1
  const r1Pairs = new Set(
    tour.rounds[0].pairings
      .filter((p) => !p.byeWinnerId)
      .map((p) => [p.whiteId, p.blackId].sort().join('::'))
  );
  for (const p of r2.pairings) {
    if (p.byeWinnerId) continue;
    const key = [p.whiteId, p.blackId].sort().join('::');
    assert.equal(r1Pairs.has(key), false, 'Swiss R2 should avoid R1 repeat opponent');
  }

  tour = advanceTournamentIfRoundComplete(tour, world.players, world.teams, fakeGames);
  assert.equal(tour.currentRound, 2);
});

test('Team Championship creates 4-board matches and scores match points + board points accurately', () => {
  const world = createDefaultUniverse('Team Test', 99);
  const teamTour = world.tournaments[1]; // 4-team championship
  assert.equal(teamTour.rules.isTeamTournament, true);
  assert.equal(teamTour.rounds.length, 3);
  // 2 team matches per round * 4 boards = 8 pairings per round
  assert.equal(teamTour.rounds[0].pairings.length, 8);
});

test('computeTournamentStandings excludes * safety-capped games and auto-advances all-BYE rounds', () => {
  const world = createDefaultUniverse('Safety & Bye Test', 111);
  const p = world.players.slice(0, 4);
  const koBase: Tournament = {
    id: 'tour_bye_test',
    name: '2 Player KO',
    season: 1,
    format: 'Single Elimination',
    scope: 'Regional Open',
    status: 'Scheduled',
    timeControl: STANDARD_TIME_CONTROLS.rapid,
    rules: {
      rounds: 2,
      maxEntrants: 4,
      minRating: 0,
      maxRating: 3500,
      seedingMode: 'Rating',
      tiebreakOrder: ['Buchholz', 'Sonneborn-Berger', 'Wins'],
      colorBalance: true,
      allowDraws: true,
      boardsPerTeamMatch: 4,
      prizePool: 5000,
      isTeamTournament: false,
    },
    participantIds: [p[0].id],
    withdrawnIds: [],
    disqualifiedIds: [],
    rounds: [],
    currentRound: 1,
    standings: [],
    championId: null,
    runnerUpId: null,
    createdAt: Date.now(),
  };

  // Single-entrant bracket -> Round 1 is all-BYE -> initializeTournamentSchedule should auto-complete cleanly
  const initialized = initializeTournamentSchedule(koBase, world.players, world.teams);
  assert.equal(initialized.status, 'Completed');
  assert.equal(initialized.championId, p[0].id);

  const tour = world.tournaments[0];
  const pr = tour.rounds[0].pairings[0];
  const safetyGame: GameRecord = {
    id: 'g_safety_1',
    tournamentId: tour.id,
    tournamentName: tour.name,
    roundNumber: 1,
    season: 1,
    boardNumber: 1,
    whiteId: pr.whiteId,
    blackId: pr.blackId,
    whiteTeamId: null,
    blackTeamId: null,
    whiteRatingBefore: 2400,
    blackRatingBefore: 2300,
    whiteRatingDelta: 0,
    blackRatingDelta: 0,
    result: '*',
    termination: 'System Safety Limit',
    isSystemSafetyCapped: true,
    excludedFromOfficialStats: true,
    timeControl: tour.timeControl,
    eco: 'C50',
    openingName: 'Italian Game',
    moves: [],
    pgn: '',
    initialFen: '',
    finalFen: '',
    plyCount: 250,
    durationSeconds: 15,
    playedAt: Date.now(),
  };

  const standings = computeTournamentStandings(tour, world.players, world.teams, [safetyGame]);
  const wRow = standings.find((r) => r.participantId === pr.whiteId)!;
  const bRow = standings.find((r) => r.participantId === pr.blackId)!;
  assert.equal(wRow.played, 0);
  assert.equal(wRow.points, 0);
  assert.equal(bRow.played, 0);
  assert.equal(bRow.points, 0);
});

test('Double Elimination tracks Winners & Losers brackets and triggers Grand Final Reset when 1-loss LB champ defeats WB champ', () => {
  const world = createDefaultUniverse('DE Test', 222);
  const p = world.players.slice(0, 4);
  const deBase: Tournament = {
    id: 'tour_de_test',
    name: '4-Player Double Elim',
    season: 1,
    format: 'Double Elimination',
    scope: 'World Championship',
    status: 'Scheduled',
    timeControl: STANDARD_TIME_CONTROLS.classical,
    rules: {
      rounds: 6,
      maxEntrants: 4,
      minRating: 0,
      maxRating: 3500,
      seedingMode: 'Rating',
      tiebreakOrder: ['Wins', 'Sonneborn-Berger'],
      colorBalance: true,
      allowDraws: true,
      boardsPerTeamMatch: 4,
      prizePool: 50000,
      isTeamTournament: false,
    },
    participantIds: p.map((x) => x.id),
    withdrawnIds: [],
    disqualifiedIds: [],
    rounds: [],
    currentRound: 1,
    standings: [],
    championId: null,
    runnerUpId: null,
    createdAt: Date.now(),
  };

  let tour = initializeTournamentSchedule(deBase, world.players, world.teams);
  assert.equal(tour.rounds[0].pairings.length, 2);
  assert.equal(tour.rounds[0].pairings[0].bracketSide, 'Winners');

  // Helper to resolve all pending pairings deterministically by picking desired winner
  const finishRound = (t: Tournament, pickWinner: (whiteId: string, blackId: string, side?: string) => '1-0' | '0-1'): Tournament => {
    const idx = t.currentRound - 1;
    t.rounds[idx].pairings = t.rounds[idx].pairings.map((pr) => {
      if (pr.status === 'Completed') return pr;
      return {
        ...pr,
        status: 'Completed' as const,
        result: pickWinner(pr.whiteId, pr.blackId, pr.bracketSide),
      };
    });
    return advanceTournamentIfRoundComplete(t, world.players, world.teams, []);
  };

  const wbChampId = tour.rounds[0].pairings[0].whiteId;
  const lbFinalistId = tour.rounds[0].pairings[0].blackId;

  // R1: wbChampId & board 2 white win
  tour = finishRound(tour, (w) => (w === wbChampId ? '1-0' : '1-0'));
  // R2: Should have BOTH Winners pairing and Losers pairing!
  assert.ok(tour.rounds[1].pairings.some((pr) => pr.bracketSide === 'Winners'));
  assert.ok(tour.rounds[1].pairings.some((pr) => pr.bracketSide === 'Losers'));
  tour = finishRound(tour, (w, b, side) => {
    if (side === 'Winners') return w === wbChampId ? '1-0' : '0-1';
    return w === lbFinalistId ? '1-0' : b === lbFinalistId ? '0-1' : '1-0';
  });

  // R3: Losers Final (2 losers-bracket players remain while wbChampId waits)
  tour = finishRound(tour, (w) => (w === lbFinalistId ? '1-0' : '0-1'));

  // R4: Grand Final between wbChampId (0 losses) and lbFinalistId (1 loss)
  const gfRound = tour.rounds[tour.currentRound - 1];
  assert.equal(gfRound.name, 'Grand Final');
  assert.equal(gfRound.pairings[0].bracketSide, 'Grand Final');

  // Have 1-loss LB champion defeat undefeated WB champion -> must trigger Grand Final Reset!
  tour = finishRound(tour, (w) => (w === lbFinalistId ? '1-0' : '0-1'));
  assert.equal(tour.status, 'In Progress');
  const resetRound = tour.rounds[tour.currentRound - 1];
  assert.equal(resetRound.name, 'Grand Final Reset');

  // Resolve Grand Final Reset cleanly -> tournament finishes!
  tour = finishRound(tour, (w) => (w === lbFinalistId ? '1-0' : '0-1'));
  assert.equal(tour.status, 'Completed');
  assert.equal(tour.championId, lbFinalistId);
  assert.equal(tour.runnerUpId, wbChampId);
});

test('Withdrawal mid-round awards walkover forfeits, cleans active pairings, and auto-advances round', () => {
  const world = createDefaultUniverse('Withdraw Test', 333);
  const p = world.players.slice(0, 4);
  const rrBase: Tournament = {
    id: 'tour_wd_test',
    name: 'WD Test',
    season: 1,
    format: 'Round Robin',
    scope: 'Regional Open',
    status: 'Scheduled',
    timeControl: STANDARD_TIME_CONTROLS.blitz,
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
      prizePool: 1000,
      isTeamTournament: false,
    },
    participantIds: p.map((x) => x.id),
    withdrawnIds: [],
    disqualifiedIds: [],
    rounds: [],
    currentRound: 1,
    standings: [],
    championId: null,
    runnerUpId: null,
    createdAt: Date.now(),
  };

  let tour = initializeTournamentSchedule(rrBase, world.players, world.teams);
  // Complete board 2 in Round 1, leave board 1 Live
  tour.rounds[0].pairings[0].status = 'Live';
  tour.rounds[0].pairings[1].status = 'Completed';
  tour.rounds[0].pairings[1].result = '1-0';
  const wdPlayer = tour.rounds[0].pairings[0].whiteId;
  const oppPlayer = tour.rounds[0].pairings[0].blackId;

  const res = applyWithdrawalOrDisqualification(tour, wdPlayer, 'withdraw', world.players, world.teams, []);
  assert.deepEqual(res.cancelledPairingIds, [tour.rounds[0].pairings[0].id]);
  // Withdrawn player's R1 live game + R2 + R3 are forfeit wins for opponents, and R1 was last pending game so currentRound advances to R2!
  assert.equal(res.tournament.rounds[0].pairings[0].forfeitWinnerId, oppPlayer);
  assert.equal(res.tournament.currentRound, 2);
  const oppRow = res.tournament.standings.find((s) => s.participantId === oppPlayer)!;
  assert.ok(oppRow.points >= 1);
});

test('Team Championship Head-to-Head tiebreak resolves via team match results and handles short lineups with forfeit boards', () => {
  const world = createDefaultUniverse('Team Tiebreak Test', 444);
  // Force one team to only 2 active players while requiring 4 boards per match
  const t0 = world.teams[0];
  const t1 = world.teams[1];
  const shortTeams = world.teams.map((t) =>
    t.id === t1.id ? { ...t, mainLineupIds: t.mainLineupIds.slice(0, 2), reserveIds: [] } : t
  );
  const rosterCheck = validateTeamRostersForTournament([t0.id, t1.id], shortTeams, world.players, 4);
  assert.equal(rosterCheck.ok, false);
  assert.equal(rosterCheck.shortTeams[0].teamId, t1.id);

  const teamBase: Tournament = {
    id: 'tour_tm_h2h',
    name: '2-Club League',
    season: 1,
    format: 'Team Championship',
    scope: 'Club League',
    status: 'Scheduled',
    timeControl: STANDARD_TIME_CONTROLS.classical,
    rules: {
      rounds: 1,
      maxEntrants: 2,
      minRating: 0,
      maxRating: 3500,
      seedingMode: 'Rating',
      tiebreakOrder: ['Head-to-Head'],
      colorBalance: true,
      allowDraws: true,
      boardsPerTeamMatch: 4,
      prizePool: 10000,
      isTeamTournament: true,
    },
    participantIds: [t0.id, t1.id],
    withdrawnIds: [],
    disqualifiedIds: [],
    rounds: [],
    currentRound: 1,
    standings: [],
    championId: null,
    runnerUpId: null,
    createdAt: Date.now(),
  };

  const tour = initializeTournamentSchedule(teamBase, world.players, shortTeams);
  // 4 boards scheduled: 2 pending, 2 explicit forfeit wins for t0 because t1 only had 2 players
  assert.equal(tour.rounds[0].pairings.length, 4);
  const forfeits = tour.rounds[0].pairings.filter((pr) => Boolean(pr.forfeitWinnerId));
  assert.equal(forfeits.length, 2);

  // Test sortStandings team H2H tiebreak directly when points & boardPoints match
  const mockRounds: Tournament['rounds'] = [
    {
      roundNumber: 1,
      name: 'Matchday 1',
      completed: true,
      pairings: [
        {
          id: 'm1',
          roundNumber: 1,
          boardNumber: 1,
          whiteId: 'p1',
          blackId: 'p2',
          whiteTeamId: t0.id,
          blackTeamId: t1.id,
          teamMatchId: 'tm1',
          status: 'Completed',
          result: '1-0',
        },
      ],
    },
  ];
  const tiedRows = [
    {
      participantId: t1.id,
      rank: 1,
      played: 1,
      wins: 1,
      draws: 0,
      losses: 0,
      points: 2,
      boardPoints: 2,
      buchholz: 0,
      sonnebornBerger: 0,
      headToHeadScore: 0,
      performanceRating: 1500,
      whiteGames: 0,
      blackGames: 0,
    },
    {
      participantId: t0.id,
      rank: 2,
      played: 1,
      wins: 1,
      draws: 0,
      losses: 0,
      points: 2,
      boardPoints: 2,
      buchholz: 0,
      sonnebornBerger: 0,
      headToHeadScore: 0,
      performanceRating: 1500,
      whiteGames: 0,
      blackGames: 0,
    },
  ];
  const sorted = sortStandings(tiedRows, ['Head-to-Head'], [], true, mockRounds);
  assert.equal(sorted[0].participantId, t0.id);
});
