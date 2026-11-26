import {
  AIPlayer,
  GameRecord,
  GameResult,
  RatingSystemType,
  TimeControlCategory,
} from '../types/chess';

export function getPlayerRating(player: AIPlayer, category: TimeControlCategory): number {
  switch (category) {
    case 'Classical':
      return player.ratings.classical;
    case 'Rapid':
      return player.ratings.rapid;
    case 'Blitz':
      return player.ratings.blitz;
    case 'Bullet':
      return player.ratings.bullet;
  }
}

export function setPlayerRating(
  player: AIPlayer,
  category: TimeControlCategory,
  newRating: number
): AIPlayer {
  const rounded = Math.max(400, Math.round(newRating));
  const ratings = { ...player.ratings };
  if (category === 'Classical') {
    ratings.classical = rounded;
    ratings.peakClassical = Math.max(ratings.peakClassical, rounded);
  } else if (category === 'Rapid') {
    ratings.rapid = rounded;
    ratings.peakRapid = Math.max(ratings.peakRapid, rounded);
  } else if (category === 'Blitz') {
    ratings.blitz = rounded;
    ratings.peakBlitz = Math.max(ratings.peakBlitz, rounded);
  } else {
    ratings.bullet = rounded;
  }
  return { ...player, ratings };
}

export function calculateEloUpdate(params: {
  ratingA: number;
  ratingB: number;
  scoreA: number; // 1 for win, 0.5 for draw, 0 for loss
  gamesPlayedA: number;
  gamesPlayedB: number;
}): { deltaA: number; deltaB: number } {
  const kFactor = (rating: number, games: number): number => {
    if (games < 20) return 40;
    if (rating < 2300) return 24;
    if (rating < 2500) return 16;
    return 12;
  };

  const expectedA = 1 / (1 + Math.pow(10, (params.ratingB - params.ratingA) / 400));
  const expectedB = 1 - expectedA;
  const kA = kFactor(params.ratingA, params.gamesPlayedA);
  const kB = kFactor(params.ratingB, params.gamesPlayedB);

  const deltaA = Math.round(kA * (params.scoreA - expectedA));
  const deltaB = Math.round(kB * ((1 - params.scoreA) - expectedB));

  return { deltaA, deltaB };
}

// Glicko-2 single-game rating period update
export function calculateGlicko2Update(params: {
  ratingA: number;
  rdA: number;
  volA: number;
  ratingB: number;
  rdB: number;
  volB: number;
  scoreA: number;
}): {
  deltaA: number;
  newRdA: number;
  newVolA: number;
  deltaB: number;
  newRdB: number;
  newVolB: number;
} {
  const SCALE = 173.7178;
  const TAU = 0.5;

  const stepOne = (
    r: number,
    rd: number,
    vol: number,
    oppR: number,
    oppRd: number,
    score: number
  ) => {
    const mu = (r - 1500) / SCALE;
    const phi = rd / SCALE;
    const oppMu = (oppR - 1500) / SCALE;
    const oppPhi = oppRd / SCALE;

    const g = 1 / Math.sqrt(1 + (3 * oppPhi * oppPhi) / (Math.PI * Math.PI));
    const E = 1 / (1 + Math.exp(-g * (mu - oppMu)));
    const v = 1 / (g * g * E * (1 - E));
    const delta = v * g * (score - E);

    const a = Math.log(vol * vol);
    const f = (x: number) => {
      const ex = Math.exp(x);
      return (
        (ex * (delta * delta - phi * phi - v - ex)) /
          (2 * Math.pow(phi * phi + v + ex, 2)) -
        (x - a) / (TAU * TAU)
      );
    };

    let A = a;
    let B: number;
    if (delta * delta > phi * phi + v) {
      B = Math.log(delta * delta - phi * phi - v);
    } else {
      let k = 1;
      while (f(a - k * TAU) < 0 && k < 50) k++;
      B = a - k * TAU;
    }

    let fA = f(A);
    let fB = f(B);
    for (let iter = 0; iter < 30 && Math.abs(B - A) > 1e-6; iter++) {
      const C = A + ((A - B) * fA) / (fB - fA);
      const fC = f(C);
      if (fC * fB <= 0) {
        A = B;
        fA = fB;
      } else {
        fA /= 2;
      }
      B = C;
      fB = fC;
    }

    const newVol = Math.exp(A / 2);
    const phiStar = Math.sqrt(phi * phi + newVol * newVol);
    const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
    const newMu = mu + newPhi * newPhi * g * (score - E);

    const newRating = Math.round(newMu * SCALE + 1500);
    const newRd = Math.max(35, Math.min(350, Math.round(newPhi * SCALE)));

    return {
      delta: newRating - Math.round(r),
      newRd,
      newVol: Number(newVol.toFixed(4)),
    };
  };

  const resA = stepOne(params.ratingA, params.rdA, params.volA, params.ratingB, params.rdB, params.scoreA);
  const resB = stepOne(params.ratingB, params.rdB, params.volB, params.ratingA, params.rdA, 1 - params.scoreA);

  return {
    deltaA: resA.delta,
    newRdA: resA.newRd,
    newVolA: resA.newVol,
    deltaB: resB.delta,
    newRdB: resB.newRd,
    newVolB: resB.newVol,
  };
}

export function applyMatchRatingUpdates(params: {
  white: AIPlayer;
  black: AIPlayer;
  result: GameResult;
  category: TimeControlCategory;
  ratingSystem: RatingSystemType;
  gameId: string;
  season: number;
}): {
  updatedWhite: AIPlayer;
  updatedBlack: AIPlayer;
  whiteDelta: number;
  blackDelta: number;
} {
  if (params.result === '*') {
    return {
      updatedWhite: params.white,
      updatedBlack: params.black,
      whiteDelta: 0,
      blackDelta: 0,
    };
  }
  const scoreWhite = params.result === '1-0' ? 1 : params.result === '1/2-1/2' ? 0.5 : 0;
  const rW = getPlayerRating(params.white, params.category);
  const rB = getPlayerRating(params.black, params.category);

  let whiteDelta = 0;
  let blackDelta = 0;
  let newRdW = params.white.ratings.rd;
  let newVolW = params.white.ratings.volatility;
  let newRdB = params.black.ratings.rd;
  let newVolB = params.black.ratings.volatility;

  if (params.ratingSystem === 'Glicko-2') {
    const g2 = calculateGlicko2Update({
      ratingA: rW,
      rdA: params.white.ratings.rd,
      volA: params.white.ratings.volatility,
      ratingB: rB,
      rdB: params.black.ratings.rd,
      volB: params.black.ratings.volatility,
      scoreA: scoreWhite,
    });
    whiteDelta = g2.deltaA;
    blackDelta = g2.deltaB;
    newRdW = g2.newRdA;
    newVolW = g2.newVolA;
    newRdB = g2.newRdB;
    newVolB = g2.newVolB;
  } else {
    const elo = calculateEloUpdate({
      ratingA: rW,
      ratingB: rB,
      scoreA: scoreWhite,
      gamesPlayedA: params.white.development.experienceGames,
      gamesPlayedB: params.black.development.experienceGames,
    });
    whiteDelta = elo.deltaA;
    blackDelta = elo.deltaB;
  }

  let updatedWhite = setPlayerRating(params.white, params.category, rW + whiteDelta);
  let updatedBlack = setPlayerRating(params.black, params.category, rB + blackDelta);

  const now = Date.now();
  updatedWhite = {
    ...updatedWhite,
    ratings: {
      ...updatedWhite.ratings,
      rd: newRdW,
      volatility: newVolW,
      history: [
        ...updatedWhite.ratings.history.slice(-119),
        {
          season: params.season,
          rating: getPlayerRating(updatedWhite, params.category),
          category: params.category,
          gameId: params.gameId,
          delta: whiteDelta,
          timestamp: now,
          reason: 'Match',
        },
      ],
    },
  };

  updatedBlack = {
    ...updatedBlack,
    ratings: {
      ...updatedBlack.ratings,
      rd: newRdB,
      volatility: newVolB,
      history: [
        ...updatedBlack.ratings.history.slice(-119),
        {
          season: params.season,
          rating: getPlayerRating(updatedBlack, params.category),
          category: params.category,
          gameId: params.gameId,
          delta: blackDelta,
          timestamp: now,
          reason: 'Match',
        },
      ],
    },
  };

  return { updatedWhite, updatedBlack, whiteDelta, blackDelta };
}

export function attachRatingDeltasToGame(
  game: GameRecord,
  whiteDelta: number,
  blackDelta: number
): GameRecord {
  return {
    ...game,
    whiteRatingDelta: whiteDelta,
    blackRatingDelta: blackDelta,
  };
}
