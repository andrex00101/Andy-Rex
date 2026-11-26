import { GameRecord, LiveMatchState, Tournament, UniverseWorld } from '../types/chess';

export function isOfficialGameRecord(g: GameRecord): boolean {
  return g.result !== '*' && !g.excludedFromOfficialStats && !g.isSystemSafetyCapped;
}

export function adjudicateSafetyCapPosition(evalCp: number): '1-0' | '0-1' | '1/2-1/2' {
  if (evalCp >= 150) return '1-0';
  if (evalCp <= -150) return '0-1';
  return '1/2-1/2';
}

export function isTrueFinalRoundName(name?: string): boolean {
  if (!name) return false;
  const lower = name.toLowerCase();
  return lower.includes('final') && !lower.includes('semi');
}

export function reconcileLiveMatchWorldState(world: UniverseWorld): UniverseWorld {
  const gamesById = new Map(world.games.map((g) => [g.id, g]));
  const gamesByPairingKey = new Map<string, GameRecord>();
  for (const g of world.games) {
    gamesByPairingKey.set(`${g.tournamentId}::${g.roundNumber}::${g.boardNumber}`, g);
  }

  // Build map of tournament round names to repair legacy isFinalMatch false-positives on Semifinals
  const roundNameByTourRound = new Map<string, string>();
  for (const t of world.tournaments) {
    for (const r of t.rounds) {
      roundNameByTourRound.set(`${t.id}::${r.roundNumber}`, r.name);
    }
  }

  let gamesChanged = false;
  const repairedGames = world.games.map((g) => {
    const rName = roundNameByTourRound.get(`${g.tournamentId}::${g.roundNumber}`);
    if (rName && rName.toLowerCase().includes('semi') && g.isFinalMatch) {
      gamesChanged = true;
      return { ...g, isFinalMatch: false };
    }
    return g;
  });

  const activeLiveIds = new Set(
    world.activeLiveMatches.filter((m) => m.status !== 'Finished').map((m) => m.pairingId)
  );
  const finishedLiveByPairingId = new Map(
    world.activeLiveMatches.filter((m) => m.status === 'Finished').map((m) => [m.pairingId, m])
  );

  let changed = gamesChanged;

  const repairedTournaments = world.tournaments.map((t) => {
    let tChanged = false;
    const nextRounds = t.rounds.map((r) => {
      let rChanged = false;
      const nextPairings = r.pairings.map((p) => {
        if (p.status !== 'Live') return p;

        // If an active/paused live match tracks it, keep it Live
        if (activeLiveIds.has(p.id)) return p;

        // If a finished game already exists for this pairing, repair to Completed
        const finishedLive = finishedLiveByPairingId.get(p.id);
        const existingGame =
          (p.gameId ? gamesById.get(p.gameId) : undefined) ??
          (finishedLive?.gameId ? gamesById.get(finishedLive.gameId) : undefined) ??
          gamesByPairingKey.get(`${t.id}::${p.roundNumber}::${p.boardNumber}`);

        if (existingGame) {
          rChanged = true;
          tChanged = true;
          changed = true;
          return {
            ...p,
            status: 'Completed' as const,
            gameId: existingGame.id,
            result: existingGame.result,
            isSystemSafetyCapped: existingGame.isSystemSafetyCapped,
          };
        }

        // Orphaned Live pairing (no running LiveMatchState and no saved GameRecord) -> restore Pending
        rChanged = true;
        tChanged = true;
        changed = true;
        return {
          ...p,
          status: 'Pending' as const,
        };
      });

      return rChanged ? { ...r, pairings: nextPairings } : r;
    });

    return tChanged ? { ...t, rounds: nextRounds } : t;
  });

  // Remove Finished or orphaned LiveMatchState entries pointing to already-completed pairings or missing tournaments
  const validPairingIds = new Set(
    repairedTournaments.flatMap((t) => t.rounds.flatMap((r) => r.pairings.map((p) => p.id)))
  );
  const prunedLiveMatches = world.activeLiveMatches.filter((m) => {
    if (!validPairingIds.has(m.pairingId)) {
      changed = true;
      return false;
    }
    return true;
  });

  if (!changed && prunedLiveMatches.length === world.activeLiveMatches.length) {
    return world;
  }

  return {
    ...world,
    games: gamesChanged ? repairedGames : world.games,
    tournaments: repairedTournaments,
    activeLiveMatches: prunedLiveMatches,
  };
}

export function canAddLiveMatch(
  activeLiveMatches: LiveMatchState[],
  pairingId: string,
  maxConcurrentGames: number
): { allowed: boolean; alreadyExists?: boolean; reason?: string } {
  const existing = activeLiveMatches.find(
    (m) => m.pairingId === pairingId && m.status !== 'Finished'
  );
  if (existing) {
    return { allowed: true, alreadyExists: true };
  }
  const runningCount = activeLiveMatches.filter((m) => m.status !== 'Finished').length;
  if (runningCount >= Math.max(1, maxConcurrentGames)) {
    return {
      allowed: false,
      reason: `Max concurrent live boards reached (${runningCount}/${maxConcurrentGames}). Pause/finish a board or raise the limit in Settings.`,
    };
  }
  return { allowed: true };
}

export function syncLivePauseStatus(
  activeLiveMatches: LiveMatchState[],
  paused: boolean
): LiveMatchState[] {
  return activeLiveMatches.map((m) => {
    if (m.status === 'Finished') return m;
    return {
      ...m,
      status: paused ? 'Paused' : 'Active',
      thinkingNote: paused
        ? 'Broadcast paused by Commissioner.'
        : m.thinkingNote === 'Broadcast paused by Commissioner.'
        ? 'Resuming engine analysis...'
        : m.thinkingNote,
    };
  });
}

export function collectRoundPendingPairingsForBatch(
  tour: Tournament,
  activeLiveMatches: LiveMatchState[]
): {
  pendingPairings: Tournament['rounds'][number]['pairings'];
  skippedLiveCount: number;
} {
  const round = tour.rounds[tour.currentRound - 1];
  if (!round) return { pendingPairings: [], skippedLiveCount: 0 };

  const activeNonFinishedIds = new Set(
    activeLiveMatches.filter((m) => m.status !== 'Finished').map((m) => m.pairingId)
  );

  let skippedLiveCount = 0;
  const pendingPairings = round.pairings.filter((p) => {
    if (p.status === 'Completed' || p.whiteId === 'BYE' || p.blackId === 'BYE') return false;
    if (p.status === 'Live' && activeNonFinishedIds.has(p.id)) {
      skippedLiveCount++;
      return false;
    }
    return true;
  });

  return { pendingPairings, skippedLiveCount };
}
