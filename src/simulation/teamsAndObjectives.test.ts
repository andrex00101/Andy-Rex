import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultUniverse } from './universe';
import {
  assignTeamCaptain,
  computeTeamChemistry,
  movePlayerBetweenLineupAndReserve,
  reorderTeamBoardOrder,
  resolveSeasonContracts,
} from './teams';
import { buildTournamentSchedulePreview } from './tournaments';
import { evaluateAutoCompletedObjectives } from './objectives';
import { UserSettings } from '../types/chess';

function makeTestSettings(overrides: Partial<UserSettings> = {}): UserSettings {
  return {
    theme: 'dark',
    boardTheme: 'classic-wood',
    customBoardLight: '#e8d7b9',
    customBoardDark: '#b2875e',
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
    defaultAiStrengthScale: 1,
    aiThinkingTimeMs: 300,
    maxConcurrentGames: 2,
    performanceMode: 'balanced',
    ratingSystem: 'Elo',
    textSize: 'md',
    highContrast: false,
    spectatorOnlyMode: true,
    safetyCapPolicy: 'exclude',
    onboardingCompleted: true,
    pinnedRivalryIds: [],
    quietMode: false,
    notificationsEnabled: false,
    language: 'en',
    ...overrides,
  };
}

test('Team board reordering, reserve swaps, captaincy bonus, and contract renewals work deterministically', () => {
  const world = createDefaultUniverse('Team Test World', 101);
  const team = world.teams[0];
  assert.ok(team.mainLineupIds.length >= 2);

  // Board reorder swaps adjacent starters and clamps boundaries
  const firstId = team.mainLineupIds[0];
  const secondId = team.mainLineupIds[1];
  const reordered = reorderTeamBoardOrder(team, firstId, 'down');
  assert.equal(reordered.mainLineupIds[0], secondId);
  assert.equal(reordered.mainLineupIds[1], firstId);

  const boundaryNoOp = reorderTeamBoardOrder(team, firstId, 'up');
  assert.deepEqual(boundaryNoOp.mainLineupIds, team.mainLineupIds);

  // Move starter to reserve and verify 4-board cap
  const demote = movePlayerBetweenLineupAndReserve(team, world.players, secondId, false);
  assert.equal(demote.error, undefined);
  assert.ok(demote.team.reserveIds.includes(secondId));
  assert.ok(!demote.team.mainLineupIds.includes(secondId));

  // Promote back
  const promote = movePlayerBetweenLineupAndReserve(
    demote.team,
    demote.players,
    secondId,
    true
  );
  assert.equal(promote.error, undefined);
  assert.ok(promote.team.mainLineupIds.includes(secondId));

  // Captaincy adds +5 chemistry bonus
  const teamNoCaptain = { ...team, captainId: null };
  const chemWithoutCaptain = computeTeamChemistry(teamNoCaptain, world.players);
  assert.equal(chemWithoutCaptain.hasCaptain, false);
  assert.equal(chemWithoutCaptain.captainBonus, 0);

  const capAssigned = assignTeamCaptain(teamNoCaptain, world.players, firstId);
  const chemWithCaptain = computeTeamChemistry(capAssigned.team, capAssigned.players);
  assert.equal(chemWithCaptain.hasCaptain, true);
  assert.equal(chemWithCaptain.captainBonus, 5);
  assert.equal(
    chemWithCaptain.avgChemistry,
    Math.min(100, chemWithoutCaptain.avgChemistry + 5)
  );

  // Season contract resolution: high loyalty renews, low loyalty expires to Free Agency
  const renewedPlayerId = team.mainLineupIds[0];
  const expiredPlayerId = team.mainLineupIds[1];
  const tweakedPlayers = world.players.map((p) => {
    if (p.id === renewedPlayerId) {
      return {
        ...p,
        contract: { ...p.contract, seasonsRemaining: 0, loyalty: 80, salary: 20000 },
      };
    }
    if (p.id === expiredPlayerId) {
      return {
        ...p,
        contract: { ...p.contract, seasonsRemaining: 0, loyalty: 30, salary: 20000 },
      };
    }
    return p;
  });

  const resolved = resolveSeasonContracts(world.teams, tweakedPlayers);
  const afterRenewed = resolved.players.find((p) => p.id === renewedPlayerId)!;
  const afterExpired = resolved.players.find((p) => p.id === expiredPlayerId)!;

  assert.equal(afterRenewed.contract.teamId, team.id);
  assert.equal(afterRenewed.contract.seasonsRemaining, 2);
  assert.equal(afterExpired.contract.teamId, null);
  assert.equal(afterExpired.contract.role, 'Free Agent');
});

test('buildTournamentSchedulePreview handles Multi-Stage, Team Championship, and insufficient entrants', () => {
  const world = createDefaultUniverse('Preview Test World', 202);

  const emptyPreview = buildTournamentSchedulePreview(
    {
      format: 'Swiss',
      timeControlCategory: 'Classical',
      rounds: 5,
      participantIds: [world.players[0].id],
      isTeamTournament: false,
      seedingMode: 'Rating',
      colorBalance: true,
      boardsPerTeamMatch: 4,
    },
    world.players,
    world.teams
  );
  assert.equal(emptyPreview.estimatedRounds, 0);
  assert.equal(emptyPreview.round1Pairings.length, 0);

  const multiStagePreview = buildTournamentSchedulePreview(
    {
      format: 'Multi-Stage',
      timeControlCategory: 'Rapid',
      rounds: 5,
      participantIds: world.players.slice(0, 8).map((p) => p.id),
      isTeamTournament: false,
      seedingMode: 'Rating',
      colorBalance: true,
      boardsPerTeamMatch: 4,
      multiStageQualifiersPerGroup: 4,
    },
    world.players,
    world.teams
  );
  assert.ok(multiStagePreview.round1Pairings.length > 0);
  assert.match(multiStagePreview.note, /Top 4 Knockout/);

  const teamPreview = buildTournamentSchedulePreview(
    {
      format: 'Team Championship',
      timeControlCategory: 'Classical',
      rounds: 3,
      participantIds: world.teams.slice(0, 4).map((t) => t.id),
      isTeamTournament: true,
      seedingMode: 'Rating',
      colorBalance: true,
      boardsPerTeamMatch: 4,
    },
    world.players,
    world.teams
  );
  assert.ok(teamPreview.estimatedRounds >= 3);
  assert.match(teamPreview.note, /4 boards each/);
});

test('evaluateAutoCompletedObjectives tracks organic commissioner actions without penalty', () => {
  const world = createDefaultUniverse('Objectives World', 303);
  const settings = makeTestSettings();

  const initialDone = evaluateAutoCompletedObjectives(world, settings, []);
  assert.equal(initialDone.includes('academy_training'), false);
  assert.equal(initialDone.includes('team_lineup_season'), false);

  const updatedWorld = {
    ...world,
    season: 2,
    players: world.players.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            development: {
              ...p.development,
              trainingHistory: [
                {
                  id: 'tr_test_1',
                  season: 1,
                  focus: 'tactical' as const,
                  gain: 2,
                  coachName: 'Coach Alpha',
                  notes: 'Sharp tactical conversion drill',
                  timestamp: 1000,
                },
              ],
            },
          }
        : p
    ),
  };

  const nextDone = evaluateAutoCompletedObjectives(updatedWorld, settings, initialDone);
  assert.ok(nextDone.includes('academy_training'));
  assert.ok(nextDone.includes('team_lineup_season'));
});
