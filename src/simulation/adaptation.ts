import { OPENING_BOOK } from '../engine/openings';
import {
  AIPlayer,
  CareerArcStage,
  GameRecord,
  OpponentMemory,
  PlayerAttributes,
  StrengthLevel,
  TrainingRecord,
} from '../types/chess';

const STRENGTH_LADDER: Array<{ level: StrengthLevel; threshold: number }> = [
  { level: 'Beginner', threshold: 0 },
  { level: 'Developing', threshold: 1050 },
  { level: 'Club', threshold: 1300 },
  { level: 'Intermediate', threshold: 1550 },
  { level: 'Advanced', threshold: 1800 },
  { level: 'Expert', threshold: 2050 },
  { level: 'Master', threshold: 2250 },
  { level: 'Grandmaster', threshold: 2450 },
  { level: 'Elite', threshold: 2650 },
  { level: 'Super Elite', threshold: 2780 },
];

export function calibrateStrengthLevelFromRating(rating: number): StrengthLevel {
  let matched: StrengthLevel = 'Beginner';
  for (const tier of STRENGTH_LADDER) {
    if (rating >= tier.threshold) matched = tier.level;
  }
  return matched;
}

function clampAttr(v: number): number {
  return Math.max(10, Math.min(99, Math.round(v)));
}

function chooseCounterOpening(
  observedEcos: Record<string, number>,
  stylePreferred: string[]
): string | undefined {
  const sorted = Object.entries(observedEcos).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return stylePreferred[0];
  const topOppEco = sorted[0][0];

  // Pick a sound alternative opening from OPENING_BOOK that differs from what led to losses
  const alt = OPENING_BOOK.find(
    (o) => o.eco !== topOppEco && (stylePreferred.includes(o.eco) || o.styleTags.includes('Tactical') || o.styleTags.includes('Solid'))
  );
  return alt?.eco ?? stylePreferred[0];
}

export function learnFromCompletedGame(
  player: AIPlayer,
  opponent: AIPlayer,
  game: GameRecord
): AIPlayer {
  if (game.result === '*' || game.excludedFromOfficialStats) {
    return player;
  }
  const isWhite = game.whiteId === player.id;
  const won = (isWhite && game.result === '1-0') || (!isWhite && game.result === '0-1');
  const drew = game.result === '1/2-1/2';
  const lost = !won && !drew;

  // 1. Update Opponent Memory (non-omniscient: strictly from moves played in this game)
  const existingMem: OpponentMemory = player.memories[opponent.id] ?? {
    opponentId: opponent.id,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    lastEncounterSeason: game.season,
    observedOpeningsWhite: {},
    observedOpeningsBlack: {},
    prepLevel: 10,
    tacticalVulnerabilityNote: 'Gathering initial data on opponent patterns.',
    adaptationNotes: [],
  };

  const oppEcoWhite = { ...existingMem.observedOpeningsWhite };
  const oppEcoBlack = { ...existingMem.observedOpeningsBlack };
  if (isWhite) {
    oppEcoBlack[game.eco] = (oppEcoBlack[game.eco] ?? 0) + 1;
  } else {
    oppEcoWhite[game.eco] = (oppEcoWhite[game.eco] ?? 0) + 1;
  }

  // Analyze own blunders and endgame mistakes from this game's actual moves
  let ownBlunders = 0;
  let openingBlunders = 0;
  let endgameBlunders = 0;
  for (const m of game.moves) {
    const moveByWhite = m.ply % 2 === 1;
    if (moveByWhite !== isWhite) continue;
    if (m.isBlunder) {
      ownBlunders++;
      if (m.ply <= 20) openingBlunders++;
      if (m.ply >= 60) endgameBlunders++;
    }
  }

  const newLosses = existingMem.losses + (lost ? 1 : 0);
  const newWins = existingMem.wins + (won ? 1 : 0);
  const newDraws = existingMem.draws + (drew ? 1 : 0);
  const newGamesPlayed = existingMem.gamesPlayed + 1;

  // Build adaptive counter-preparation if losing repeatedly or after 2+ games
  let preparedCounterLine = existingMem.preparedCounterLine;
  const adaptationNotes = [...existingMem.adaptationNotes];
  let prepGain = 8;

  if (lost && newLosses >= 2) {
    const oppFav = isWhite ? oppEcoBlack : oppEcoWhite;
    preparedCounterLine = chooseCounterOpening(oppFav, player.preferredOpenings);
    prepGain = 18;
    const note = `Season ${game.season}: Prepared counter-repertoire (${preparedCounterLine ?? game.eco}) after ${newLosses} losses vs ${opponent.name}.`;
    if (!adaptationNotes.includes(note)) {
      adaptationNotes.unshift(note);
    }
  } else if (won && newGamesPlayed >= 2) {
    const note = `Season ${game.season}: Exploited ${game.openingName} (${game.eco}) successfully vs ${opponent.name}.`;
    if (!adaptationNotes.includes(note)) {
      adaptationNotes.unshift(note);
    }
  }

  let vulnNote = existingMem.tacticalVulnerabilityNote;
  if (ownBlunders > 0 && lost) {
    vulnNote = `${opponent.name} punished ${ownBlunders} tactical inaccuracy(ies) in ${game.openingName}.`;
  } else if (won && game.plyCount >= 70) {
    vulnNote = `Outlasted ${opponent.name} in a ${Math.ceil(game.plyCount / 2)}-move endgame battle.`;
  } else if (newGamesPlayed >= 3) {
    const topOppEco = Object.entries(isWhite ? oppEcoBlack : oppEcoWhite).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topOppEco) {
      vulnNote = `Frequently faces ${topOppEco} against ${opponent.name}; preparation level ${Math.min(100, existingMem.prepLevel + prepGain)}%.`;
    }
  }

  const updatedMemory: OpponentMemory = {
    opponentId: opponent.id,
    gamesPlayed: newGamesPlayed,
    wins: newWins,
    losses: newLosses,
    draws: newDraws,
    lastEncounterSeason: game.season,
    observedOpeningsWhite: oppEcoWhite,
    observedOpeningsBlack: oppEcoBlack,
    preparedCounterLine,
    prepLevel: Math.min(100, existingMem.prepLevel + prepGain),
    tacticalVulnerabilityNote: vulnNote,
    adaptationNotes: adaptationNotes.slice(0, 8),
  };

  // 2. General Long-Term Learning, Weakness Identification, & Short-Term Form
  const weaknesses = [...player.development.identifiedWeaknesses];
  let nextFocus = player.development.trainingFocus;
  let recommendedTraining = player.development.recommendedTraining;

  if (openingBlunders > 0) {
    if (!weaknesses.includes('Early Opening Theory Errors')) weaknesses.unshift('Early Opening Theory Errors');
    nextFocus = 'openingPrep';
    recommendedTraining = `Review ${game.openingName} (${game.eco}) lines to prevent early mistakes.`;
  } else if (endgameBlunders > 0 || (lost && game.plyCount >= 70)) {
    if (!weaknesses.includes('Late-Game Endgame Precision')) weaknesses.unshift('Late-Game Endgame Precision');
    nextFocus = 'endgame';
    recommendedTraining = 'Intensify rook & pawn endgame conversion drills.';
  } else if (ownBlunders >= 2) {
    if (!weaknesses.includes('Tactical Oversight Under Pressure')) weaknesses.unshift('Tactical Oversight Under Pressure');
    nextFocus = 'tactical';
    recommendedTraining = 'Run tactical calculation & motif recognition sessions.';
  } else if (game.termination === 'Time Forfeit' && lost) {
    if (!weaknesses.includes('Clock Management Trouble')) weaknesses.unshift('Clock Management Trouble');
    nextFocus = 'timeManagement';
    recommendedTraining = 'Practice rapid time-allocation discipline.';
  }

  // Experience & gradual attribute growth toward potential
  const attr = { ...player.attributes };
  const growthCap = player.development.potentialRating > player.ratings.classical ? 1 : 0;
  if (lost && ownBlunders > 0 && player.development.experienceGames % 3 === 0) {
    // Learns from losses!
    attr[nextFocus] = clampAttr(attr[nextFocus] + 1);
  } else if (won && growthCap > 0 && player.development.experienceGames % 4 === 0) {
    attr[nextFocus] = clampAttr(attr[nextFocus] + 1);
  }

  // Short-term form (-20..+20)
  const formDelta = won ? 3 : drew ? 0 : -3;
  const nextForm = Math.max(-20, Math.min(20, player.development.form + formDelta));

  // Calibrate strength tier dynamically if rating moved significantly
  const avgCoreRating = Math.round((player.ratings.classical + player.ratings.rapid) / 2);
  const newStrengthLevel = calibrateStrengthLevelFromRating(avgCoreRating);

  // Career Arc stage
  const newExp = player.development.experienceGames + 1;
  const arcStage = computeCareerArcStage(
    player.age,
    player.ratings.classical,
    player.ratings.peakClassical,
    player.development.potentialRating,
    newExp,
    player.titles.length,
    player.retired
  );

  return {
    ...player,
    strengthLevel: newStrengthLevel,
    attributes: attr,
    memories: {
      ...player.memories,
      [opponent.id]: updatedMemory,
    },
    development: {
      ...player.development,
      arcStage,
      form: nextForm,
      experienceGames: newExp,
      trainingFocus: nextFocus,
      identifiedWeaknesses: weaknesses.slice(0, 5),
      recommendedTraining,
    },
  };
}

export function computeCareerArcStage(
  age: number,
  currentRating: number,
  peakRating: number,
  potential: number,
  games: number,
  titlesCount: number,
  retired: boolean
): CareerArcStage {
  if (retired) return 'Retired';
  if (age >= 46 && currentRating < peakRating - 70) return 'Semi-Retired';
  if (age >= 38) return 'Veteran';
  if (titlesCount >= 3 && currentRating >= 2600) return 'Dominant Champion';
  if (age <= 20 && games < 25) return 'Prospect';
  if (age <= 23 && currentRating >= potential - 140) return 'Rising Star';
  if (games >= 10 && currentRating >= peakRating - 15 && age <= 26) return 'Breakthrough';
  if (currentRating >= peakRating - 35) return 'Prime';
  return 'Plateau';
}

export function runTrainingSession(
  player: AIPlayer,
  focus: keyof PlayerAttributes,
  coachName: string,
  season: number,
  intensity = 1
): AIPlayer {
  const ageFactor = player.age <= 24 ? 2 : player.age <= 32 ? 1 : 0.5;
  const gain = Math.max(1, Math.round(ageFactor * intensity));
  const updatedAttr = {
    ...player.attributes,
    [focus]: clampAttr(player.attributes[focus] + gain),
  };

  const record: TrainingRecord = {
    id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    season,
    focus,
    coachName,
    gain,
    notes: `Completed focused ${focus} academy module (+${gain} pts).`,
    timestamp: Date.now(),
  };

  // Clear related weakness if trained sufficiently
  const weaknesses = player.development.identifiedWeaknesses.filter((w) => {
    if (focus === 'openingPrep' && w.includes('Opening')) return false;
    if (focus === 'endgame' && w.includes('Endgame')) return false;
    if (focus === 'tactical' && w.includes('Tactical')) return false;
    if (focus === 'timeManagement' && w.includes('Clock')) return false;
    return true;
  });

  // Small natural classical/rapid rating calibration lift for young prospects training hard
  const potentialHeadroom = Math.max(0, player.development.potentialRating - player.ratings.classical);
  const devLift = potentialHeadroom > 40 ? Math.min(8, gain * 3) : 0;
  const nextClassical = player.ratings.classical + devLift;
  const nextRapid = player.ratings.rapid + devLift;
  const now = record.timestamp;

  const extraHistory =
    devLift > 0
      ? [
          {
            season,
            rating: nextClassical,
            category: 'Classical' as const,
            gameId: `training_${record.id}`,
            delta: devLift,
            timestamp: now,
            reason: 'Training' as const,
          },
          {
            season,
            rating: nextRapid,
            category: 'Rapid' as const,
            gameId: `training_${record.id}_rapid`,
            delta: devLift,
            timestamp: now,
            reason: 'Training' as const,
          },
        ]
      : [];

  return {
    ...player,
    strengthLevel: calibrateStrengthLevelFromRating(Math.round((nextClassical + nextRapid) / 2)),
    attributes: updatedAttr,
    ratings: {
      ...player.ratings,
      classical: nextClassical,
      rapid: nextRapid,
      peakClassical: Math.max(player.ratings.peakClassical, nextClassical),
      peakRapid: Math.max(player.ratings.peakRapid, nextRapid),
      history: [...player.ratings.history, ...extraHistory].slice(-120),
    },
    development: {
      ...player.development,
      trainingFocus: focus,
      form: Math.min(20, player.development.form + 2),
      identifiedWeaknesses: weaknesses,
      trainingHistory: [record, ...player.development.trainingHistory].slice(0, 30),
    },
  };
}

export function progressPlayerSeason(player: AIPlayer, newSeason: number): AIPlayer {
  const nextAge = player.age + 1;
  let retired = player.retired;
  const attr = { ...player.attributes };
  let ratingDrift = 0;

  if (!retired) {
    if (nextAge <= 23 && player.ratings.classical < player.development.potentialRating) {
      // Young prospect natural growth
      ratingDrift = Math.min(25, Math.round((player.development.potentialRating - player.ratings.classical) * 0.12));
      attr.tactical = clampAttr(attr.tactical + 1);
      attr.openingPrep = clampAttr(attr.openingPrep + 1);
    } else if (nextAge >= 42) {
      // Veteran tactical/time-management gradual decline while positional/endgame stays sharp
      ratingDrift = -Math.min(18, (nextAge - 40) * 3);
      attr.tactical = clampAttr(attr.tactical - 1);
      attr.timeManagement = clampAttr(attr.timeManagement - 1);
      if (nextAge >= 55) retired = true;
    }
  }

  const nextClassical = Math.max(800, player.ratings.classical + ratingDrift);
  const nextRapid = Math.max(800, player.ratings.rapid + ratingDrift);
  const nextBlitz = Math.max(800, player.ratings.blitz + ratingDrift);
  const actualDrift = nextClassical - player.ratings.classical;
  const nextPeakClassical = Math.max(player.ratings.peakClassical, nextClassical);
  const nextPeakRapid = Math.max(player.ratings.peakRapid, nextRapid);
  const nextPeakBlitz = Math.max(player.ratings.peakBlitz, nextBlitz);

  const arcStage = computeCareerArcStage(
    nextAge,
    nextClassical,
    nextPeakClassical,
    player.development.potentialRating,
    player.development.experienceGames,
    player.titles.length,
    retired
  );

  const seasonsRemaining = Math.max(0, player.contract.seasonsRemaining - 1);
  const driftSnapshot =
    actualDrift !== 0
      ? [
          {
            season: newSeason,
            rating: nextClassical,
            category: 'Classical' as const,
            gameId: `season_drift_s${newSeason}`,
            delta: actualDrift,
            timestamp: Date.now(),
            reason: 'Season Drift' as const,
          },
        ]
      : [];

  return {
    ...player,
    age: nextAge,
    retired,
    strengthLevel: calibrateStrengthLevelFromRating(nextClassical),
    attributes: attr,
    ratings: {
      ...player.ratings,
      classical: nextClassical,
      rapid: nextRapid,
      blitz: nextBlitz,
      peakClassical: nextPeakClassical,
      peakRapid: nextPeakRapid,
      peakBlitz: nextPeakBlitz,
      history: [...player.ratings.history, ...driftSnapshot].slice(-120),
    },
    contract: {
      ...player.contract,
      seasonsRemaining,
      teamId: seasonsRemaining === 0 && !retired ? player.contract.teamId : player.contract.teamId,
    },
    development: {
      ...player.development,
      arcStage,
      form: Math.round(player.development.form * 0.4), // Partial season form reset
    },
  };
}
