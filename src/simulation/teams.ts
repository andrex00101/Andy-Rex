import { AIPlayer, AITeam, PlayerAttributes } from '../types/chess';
import { runTrainingSession } from './adaptation';

export interface CoachReport {
  teamId: string;
  coachName: string;
  squadRating: number;
  avgChemistry: number;
  strengths: string[];
  weaknesses: string[];
  recommendedLineupIds: string[];
  recommendedReserveIds: string[];
  trainingDirectives: Array<{
    playerId: string;
    playerName: string;
    focus: keyof PlayerAttributes;
    reason: string;
  }>;
  transferAdvice: string;
}

export function computeTransferSigningFee(player: AIPlayer): number {
  return Math.max(8000, Math.round(player.ratings.classical * 12));
}

export function computeTeamChemistry(
  team: AITeam,
  allPlayers: AIPlayer[]
): {
  avgChemistry: number;
  hasCaptain: boolean;
  captainBonus: number;
  activeCount: number;
  mainCount: number;
} {
  const squad = allPlayers.filter((p) => p.contract.teamId === team.id && !p.retired);
  if (squad.length === 0) {
    return {
      avgChemistry: 0,
      hasCaptain: false,
      captainBonus: 0,
      activeCount: 0,
      mainCount: 0,
    };
  }

  let pairSum = 0;
  let pairCount = 0;
  for (let i = 0; i < squad.length; i++) {
    for (let j = i + 1; j < squad.length; j++) {
      const a = squad[i];
      const b = squad[j];
      pairSum += a.chemistry[b.id] ?? 55;
      pairCount++;
    }
  }

  const hasCaptain = Boolean(
    team.captainId && squad.some((p) => p.id === team.captainId)
  );
  const captainBonus = hasCaptain ? 5 : 0;
  const rawAvg = pairCount > 0 ? Math.round(pairSum / pairCount) : 60;
  return {
    avgChemistry: Math.min(100, rawAvg + captainBonus),
    hasCaptain,
    captainBonus,
    activeCount: squad.length,
    mainCount: team.mainLineupIds.filter((id) => squad.some((p) => p.id === id)).length,
  };
}

export function reorderTeamBoardOrder(
  team: AITeam,
  playerId: string,
  direction: 'up' | 'down'
): AITeam {
  const idx = team.mainLineupIds.indexOf(playerId);
  if (idx === -1) return team;
  const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (nextIdx < 0 || nextIdx >= team.mainLineupIds.length) return team;

  const nextMain = [...team.mainLineupIds];
  [nextMain[idx], nextMain[nextIdx]] = [nextMain[nextIdx], nextMain[idx]];
  return {
    ...team,
    mainLineupIds: nextMain,
  };
}

export function movePlayerBetweenLineupAndReserve(
  team: AITeam,
  players: AIPlayer[],
  playerId: string,
  toMain: boolean
): { team: AITeam; players: AIPlayer[]; error?: string } {
  const inMain = team.mainLineupIds.includes(playerId);
  const inReserve = team.reserveIds.includes(playerId);
  if (!inMain && !inReserve) {
    return { team, players, error: 'Player is not on this club roster.' };
  }

  let nextMain = [...team.mainLineupIds];
  let nextReserve = [...team.reserveIds];

  if (toMain) {
    if (inMain) return { team, players };
    if (nextMain.length >= 4) {
      return {
        team,
        players,
        error: 'Main lineup already has 4 boards filled. Demote a starter to Reserve first.',
      };
    }
    nextReserve = nextReserve.filter((id) => id !== playerId);
    nextMain = [...nextMain, playerId];
  } else {
    if (inReserve) return { team, players };
    nextMain = nextMain.filter((id) => id !== playerId);
    nextReserve = [...nextReserve, playerId];
  }

  const nextPlayers = players.map((p) =>
    p.id === playerId
      ? {
          ...p,
          contract: {
            ...p.contract,
            role:
              team.captainId === p.id
                ? ('Captain' as const)
                : toMain
                ? ('Main Lineup' as const)
                : ('Reserve' as const),
          },
        }
      : p
  );

  return {
    team: {
      ...team,
      mainLineupIds: nextMain,
      reserveIds: nextReserve,
    },
    players: nextPlayers,
  };
}

export function assignTeamCaptain(
  team: AITeam,
  players: AIPlayer[],
  playerId: string
): { team: AITeam; players: AIPlayer[] } {
  const nextTeam: AITeam = {
    ...team,
    captainId: playerId,
  };
  const nextPlayers = players.map((p) => {
    if (p.contract.teamId !== team.id) return p;
    if (p.id === playerId) {
      return {
        ...p,
        contract: { ...p.contract, role: 'Captain' as const },
      };
    }
    return {
      ...p,
      contract: {
        ...p.contract,
        role: nextTeam.mainLineupIds.includes(p.id)
          ? ('Main Lineup' as const)
          : ('Reserve' as const),
      },
    };
  });
  return { team: nextTeam, players: nextPlayers };
}

export function evaluateTeamByCoach(team: AITeam, allPlayers: AIPlayer[]): CoachReport {
  const squad = allPlayers.filter((p) => p.contract.teamId === team.id && !p.retired);
  const chem = computeTeamChemistry(team, allPlayers);

  // Score players according to team philosophy
  const scored = [...squad].sort((a, b) => {
    let scoreA = a.ratings.classical + a.development.form * 4;
    let scoreB = b.ratings.classical + b.development.form * 4;

    if (team.philosophy === 'Youth Prospects') {
      scoreA += a.age <= 22 ? 120 : 0;
      scoreB += b.age <= 22 ? 120 : 0;
    } else if (team.philosophy === 'Tactical Firepower') {
      scoreA += a.attributes.tactical * 2.5;
      scoreB += b.attributes.tactical * 2.5;
    } else if (team.philosophy === 'Positional School') {
      scoreA += a.attributes.positional * 2.5;
      scoreB += b.attributes.positional * 2.5;
    }
    return scoreB - scoreA;
  });

  const recommendedLineupIds = scored.slice(0, 4).map((p) => p.id);
  const recommendedReserveIds = scored.slice(4).map((p) => p.id);

  const avgRating =
    scored.length > 0
      ? Math.round(scored.reduce((s, p) => s + p.ratings.classical, 0) / scored.length)
      : 1500;

  const avgTactical =
    scored.reduce((s, p) => s + p.attributes.tactical, 0) / Math.max(1, scored.length);
  const avgEndgame =
    scored.reduce((s, p) => s + p.attributes.endgame, 0) / Math.max(1, scored.length);
  const avgOpening =
    scored.reduce((s, p) => s + p.attributes.openingPrep, 0) / Math.max(1, scored.length);

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (avgTactical >= 72) strengths.push('Sharp tactical calculation across top boards');
  else weaknesses.push('Tactical conversion needs academy drills');

  if (avgEndgame >= 72) strengths.push('High endgame precision in long matches');
  else weaknesses.push('Endgame technique trails top division rivals');

  if (avgOpening >= 72) strengths.push('Deep opening repertoire preparation');
  else weaknesses.push('Opening preparation vulnerable to surprise lines');

  if (chem.avgChemistry >= 70 && chem.hasCaptain) {
    strengths.push(`Strong locker-room chemistry (${chem.avgChemistry}%) anchored by team captain`);
  } else if (!chem.hasCaptain && scored.length > 0) {
    weaknesses.push('No active Captain designated to boost team chemistry');
  }

  const trainingDirectives = scored.slice(0, 5).map((p) => ({
    playerId: p.id,
    playerName: p.name,
    focus: p.development.trainingFocus,
    reason: p.development.recommendedTraining,
  }));

  const freeAgents = allPlayers
    .filter((p) => !p.contract.teamId && !p.retired)
    .sort((a, b) => b.development.potentialRating - a.development.potentialRating);

  let transferAdvice = 'Squad roster is balanced for the current championship cycle.';
  if (scored.length < 4 && freeAgents.length > 0) {
    transferAdvice = `Urgent: Recruit free agent ${freeAgents[0].name} (${freeAgents[0].ratings.classical}) to avoid short-lineup board forfeits.`;
  } else if (freeAgents.length > 0 && team.coach.transferAggression > 60) {
    const target =
      freeAgents.find((f) =>
        team.philosophy === 'Youth Prospects' ? f.age <= 22 : f.ratings.classical >= avgRating
      ) ?? freeAgents[0];
    const fee = computeTransferSigningFee(target);
    transferAdvice =
      team.budget >= fee
        ? `Scouting Target: ${target.name} (Age ${target.age}, Elo ${target.ratings.classical}, Signing Fee $${(fee / 1000).toFixed(0)}k).`
        : `Scouting Target: ${target.name} exceeds current club budget ($${(fee / 1000).toFixed(0)}k needed).`;
  }

  return {
    teamId: team.id,
    coachName: team.coach.name,
    squadRating: avgRating,
    avgChemistry: chem.avgChemistry,
    strengths: strengths.length > 0 ? strengths : ['Balanced multi-board discipline'],
    weaknesses: weaknesses.length > 0 ? weaknesses : ['Maintain consistency under time pressure'],
    recommendedLineupIds,
    recommendedReserveIds,
    trainingDirectives,
    transferAdvice,
  };
}

export function resolveSeasonContracts(
  teams: AITeam[],
  players: AIPlayer[]
): { teams: AITeam[]; players: AIPlayer[]; notes: string[] } {
  const teamMap = new Map(teams.map((t) => [t.id, { ...t }]));
  const notes: string[] = [];

  const updatedPlayers = players.map((p) => {
    if (!p.contract.teamId || p.retired) return p;
    const club = teamMap.get(p.contract.teamId);
    if (!club) {
      return {
        ...p,
        contract: { ...p.contract, teamId: null, role: 'Free Agent' as const, seasonsRemaining: 0 },
      };
    }

    // Annual salary upkeep (partial budget drain balanced by season sponsor stipend)
    const renewalCost = Math.max(10000, Math.round(p.contract.salary * 0.5));
    if (p.contract.seasonsRemaining === 0) {
      if (p.contract.loyalty >= 45 && club.budget >= renewalCost) {
        club.budget -= renewalCost;
        notes.push(`${p.name} renewed with ${club.shortCode} for 2 seasons ($${(renewalCost / 1000).toFixed(0)}k bonus).`);
        return {
          ...p,
          contract: {
            ...p.contract,
            seasonsRemaining: 2,
            loyalty: Math.min(100, p.contract.loyalty + 6),
          },
        };
      } else {
        club.mainLineupIds = club.mainLineupIds.filter((id) => id !== p.id);
        club.reserveIds = club.reserveIds.filter((id) => id !== p.id);
        if (club.captainId === p.id) club.captainId = club.mainLineupIds[0] ?? null;
        notes.push(`${p.name}'s contract expired and entered Free Agency from ${club.shortCode}.`);
        return {
          ...p,
          contract: {
            ...p.contract,
            teamId: null,
            role: 'Free Agent' as const,
            seasonsRemaining: 0,
            loyalty: Math.max(20, p.contract.loyalty - 8),
          },
        };
      }
    }

    return p;
  });

  // Base season sponsorship revenue for active clubs
  const updatedTeams = Array.from(teamMap.values()).map((t) => ({
    ...t,
    budget: t.budget + 45000 + t.reputation * 350,
  }));

  return { teams: updatedTeams, players: updatedPlayers, notes };
}

export function applyAutonomousCoachCycle(
  teams: AITeam[],
  players: AIPlayer[],
  season: number
): { teams: AITeam[]; players: AIPlayer[]; newsNotes: string[] } {
  const contractStep = resolveSeasonContracts(teams, players);
  let updatedPlayers = [...contractStep.players];
  const newsNotes: string[] = [...contractStep.notes];

  const updatedTeams = contractStep.teams.map((team) => {
    const report = evaluateTeamByCoach(team, updatedPlayers);
    const activeCaptain =
      team.captainId &&
      updatedPlayers.some(
        (p) => p.id === team.captainId && p.contract.teamId === team.id && !p.retired
      )
        ? team.captainId
        : report.recommendedLineupIds[0] ?? null;

    const nextTeam: AITeam = {
      ...team,
      captainId: activeCaptain,
      mainLineupIds: report.recommendedLineupIds,
      reserveIds: report.recommendedReserveIds,
    };

    const chem = computeTeamChemistry(nextTeam, updatedPlayers);
    const chemIntensity = chem.avgChemistry >= 72 ? 2 : 1;

    // Run coach-directed training on squad members (high chemistry + captain enhances drills)
    updatedPlayers = updatedPlayers.map((p) => {
      if (p.contract.teamId !== team.id || p.retired) return p;
      const role: AIPlayer['contract']['role'] =
        nextTeam.captainId === p.id
          ? 'Captain'
          : report.recommendedLineupIds.includes(p.id)
          ? 'Main Lineup'
          : 'Reserve';
      const trained = runTrainingSession(
        p,
        p.development.trainingFocus,
        team.coach.name,
        season,
        p.development.experienceGames % 2 === 0 ? chemIntensity : 1
      );
      return {
        ...trained,
        contract: {
          ...trained.contract,
          role,
        },
      };
    });

    // Autonomous recruitment if squad < 5 and budget allows
    const squadCount = updatedPlayers.filter(
      (p) => p.contract.teamId === team.id && !p.retired
    ).length;
    if (squadCount < 5) {
      const freeAgents = updatedPlayers
        .filter((p) => !p.contract.teamId && !p.retired)
        .sort((a, b) =>
          team.philosophy === 'Youth Prospects'
            ? b.development.potentialRating - a.development.potentialRating
            : b.ratings.classical - a.ratings.classical
        );
      const freeAgent = freeAgents.find((fa) => computeTransferSigningFee(fa) <= nextTeam.budget);
      if (freeAgent) {
        const fee = computeTransferSigningFee(freeAgent);
        nextTeam.budget -= fee;
        if (nextTeam.mainLineupIds.length < 4) {
          nextTeam.mainLineupIds = [...nextTeam.mainLineupIds, freeAgent.id];
        } else {
          nextTeam.reserveIds = [...nextTeam.reserveIds, freeAgent.id];
        }
        if (!nextTeam.captainId) nextTeam.captainId = freeAgent.id;

        const assignedRole =
          nextTeam.captainId === freeAgent.id
            ? ('Captain' as const)
            : nextTeam.mainLineupIds.includes(freeAgent.id)
            ? ('Main Lineup' as const)
            : ('Reserve' as const);

        updatedPlayers = updatedPlayers.map((p) =>
          p.id === freeAgent.id
            ? {
                ...p,
                contract: {
                  ...p.contract,
                  teamId: team.id,
                  role: assignedRole,
                  seasonsRemaining: 3,
                  salary: fee,
                  loyalty: 62,
                },
              }
            : p
        );
        newsNotes.push(
          `${team.name} coach ${team.coach.name} signed free agent ${freeAgent.name} (${freeAgent.ratings.classical}) for $${(
            fee / 1000
          ).toFixed(0)}k.`
        );
      }
    }

    return nextTeam;
  });

  // Update teammate chemistry gently
  const teamSquads = new Map<string, string[]>();
  for (const p of updatedPlayers) {
    if (p.contract.teamId) {
      const arr = teamSquads.get(p.contract.teamId) ?? [];
      arr.push(p.id);
      teamSquads.set(p.contract.teamId, arr);
    }
  }

  updatedPlayers = updatedPlayers.map((p) => {
    if (!p.contract.teamId) return p;
    const mates = teamSquads.get(p.contract.teamId) ?? [];
    const chem = { ...p.chemistry };
    for (const mId of mates) {
      if (mId === p.id) continue;
      chem[mId] = Math.min(100, (chem[mId] ?? 55) + 4);
    }
    return {
      ...p,
      chemistry: chem,
      contract: {
        ...p.contract,
        loyalty: Math.min(100, p.contract.loyalty + 3),
      },
    };
  });

  return { teams: updatedTeams, players: updatedPlayers, newsNotes };
}
