import type { DecadeLabel, DifficultyMode, TrendEntry, TumblerTone } from '../types/game';

export const MIN_YEAR = 2000;
export const MAX_YEAR = Math.max(2026, new Date().getUTCFullYear());
export const MAX_YEAR_TRIES = 3;
export const MAX_MONTH_TRIES = 2;

export const STANDARD_YEAR_POINTS = [350, 250, 150] as const;
export const STANDARD_YEAR_PROXIMITY_PENALTY = 25;
export const STANDARD_MONTH_POINTS = [275, 175] as const;
export const STANDARD_DAY_MAX = 275;
export const STANDARD_DAY_PENALTY = 20;

export const BOSS_YEAR_POINTS = [500, 375, 225] as const;
export const BOSS_YEAR_PROXIMITY_PENALTY = 40;
export const BOSS_MONTH_POINTS = [450, 275] as const;
export const BOSS_DAY_MAX = 450;
export const BOSS_DAY_PENALTY = 30;

export interface DifficultyConfig {
  id: DifficultyMode;
  label: string;
  tagline: string;
  eraSummary: string;
  decades: readonly DecadeLabel[];
  maxYearTries: number;
  yearNearMissWindow: number;
  standardYearProximityPenalty: number;
  bossYearProximityPenalty: number;
  maxMonthTries: number;
  standardMonthPoints: readonly number[];
  bossMonthPoints: readonly number[];
  monthNearMissWindow: number;
  revealClueOnMonthStart: boolean;
  standardDayPenalty: number;
  bossDayPenalty: number;
}

export const DIFFICULTY_CONFIG: Record<DifficultyMode, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    tagline: 'Modern Viral',
    eraSummary: `2012–${MAX_YEAR} viral memes, pop & gaming`,
    decades: ['2010s', '2020s'],
    maxYearTries: 3,
    yearNearMissWindow: 3,
    standardYearProximityPenalty: 20,
    bossYearProximityPenalty: 30,
    maxMonthTries: 3,
    standardMonthPoints: [275, 200, 125],
    bossMonthPoints: [450, 325, 200],
    monthNearMissWindow: 2,
    revealClueOnMonthStart: true,
    standardDayPenalty: 12,
    bossDayPenalty: 20,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    tagline: 'Chronically Online',
    eraSummary: 'Mostly 2010s–2020s + iconic 2000s hits',
    decades: ['2000s', '2010s', '2020s'],
    maxYearTries: 3,
    yearNearMissWindow: 2,
    standardYearProximityPenalty: 25,
    bossYearProximityPenalty: 40,
    maxMonthTries: 3,
    standardMonthPoints: [275, 200, 125],
    bossMonthPoints: [450, 325, 200],
    monthNearMissWindow: 1,
    revealClueOnMonthStart: false,
    standardDayPenalty: 15,
    bossDayPenalty: 25,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    tagline: 'Full Vault',
    eraSummary: `All 2000–${MAX_YEAR} trends & deep cuts`,
    decades: ['2000s', '2010s', '2020s'],
    maxYearTries: 3,
    yearNearMissWindow: 2,
    standardYearProximityPenalty: 25,
    bossYearProximityPenalty: 40,
    maxMonthTries: 2,
    standardMonthPoints: [275, 175],
    bossMonthPoints: [450, 275],
    monthNearMissWindow: 1,
    revealClueOnMonthStart: false,
    standardDayPenalty: 20,
    bossDayPenalty: 30,
  },
};

export function getDecadeFromYear(year: number): DecadeLabel {
  if (year < 2010) return '2000s';
  if (year < 2020) return '2010s';
  return '2020s';
}

export function pickDecadeToEliminate(
  guessYear: number,
  targetYear: number,
  alreadyEliminated: readonly DecadeLabel[],
  difficulty: DifficultyMode = 'hard'
): DecadeLabel | null {
  const activeDecades = DIFFICULTY_CONFIG[difficulty].decades;
  const targetDecade = getDecadeFromYear(targetYear);
  const guessDecade = getDecadeFromYear(guessYear);
  const remainingWrong = activeDecades.filter(
    (d) => d !== targetDecade && !alreadyEliminated.includes(d)
  );
  if (remainingWrong.length === 0) return null;
  if (guessDecade !== targetDecade && remainingWrong.includes(guessDecade)) {
    return guessDecade;
  }
  return remainingWrong[targetYear % remainingWrong.length];
}

export function getRoundMaxScore(isBoss: boolean): number {
  return isBoss ? 1400 : 900;
}

export function getPotentialYearScore(tryIndex: number, isBoss: boolean): number {
  const table = isBoss ? BOSS_YEAR_POINTS : STANDARD_YEAR_POINTS;
  return table[tryIndex] ?? 0;
}

export function getPotentialMonthScore(
  tryIndex: number,
  isBoss: boolean,
  difficulty: DifficultyMode = 'hard'
): number {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const table = isBoss ? cfg.bossMonthPoints : cfg.standardMonthPoints;
  return table[tryIndex] ?? 0;
}

export function getPotentialDayScore(isBoss: boolean): number {
  return isBoss ? BOSS_DAY_MAX : STANDARD_DAY_MAX;
}

export function scoreYearGuess(
  guessYear: number,
  targetYear: number,
  attemptNumber: number, // 1..3
  isBoss: boolean,
  difficulty: DifficultyMode = 'hard'
): {
  correct: boolean;
  score: number;
  tone: TumblerTone | null;
  direction: 'earlier' | 'later' | null;
  nearMiss: boolean;
  yearsOff: number;
} {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const yearsOff = Math.abs(guessYear - targetYear);
  if (guessYear === targetYear) {
    const table = isBoss ? BOSS_YEAR_POINTS : STANDARD_YEAR_POINTS;
    const score = table[attemptNumber - 1] ?? 0;
    return {
      correct: true,
      score,
      tone: attemptNumber === 1 ? 'mint' : 'amber',
      direction: null,
      nearMiss: false,
      yearsOff: 0,
    };
  }
  const direction = targetYear < guessYear ? 'earlier' : 'later';
  const nearMiss = yearsOff <= cfg.yearNearMissWindow;
  if (attemptNumber >= cfg.maxYearTries) {
    const thirdTryMax = isBoss ? BOSS_YEAR_POINTS[2] : STANDARD_YEAR_POINTS[2];
    const penalty = isBoss
      ? cfg.bossYearProximityPenalty
      : cfg.standardYearProximityPenalty;
    const proximityScore = Math.max(0, thirdTryMax - yearsOff * penalty);
    return {
      correct: false,
      score: proximityScore,
      tone: proximityScore > 0 ? 'amber' : 'coral',
      direction,
      nearMiss,
      yearsOff,
    };
  }
  return {
    correct: false,
    score: 0,
    tone: null,
    direction,
    nearMiss,
    yearsOff,
  };
}

export function scoreMonthGuess(
  guessMonth: number,
  targetMonth: number,
  attemptNumber: number, // 1..maxMonthTries
  isBoss: boolean,
  difficulty: DifficultyMode = 'hard'
): {
  correct: boolean;
  score: number;
  tone: TumblerTone | null;
  direction: 'earlier' | 'later' | null;
  nearMiss: boolean;
  monthsOff: number;
} {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const monthsOff = Math.abs(guessMonth - targetMonth);
  if (guessMonth === targetMonth) {
    const table = isBoss ? cfg.bossMonthPoints : cfg.standardMonthPoints;
    const score = table[attemptNumber - 1] ?? 0;
    return {
      correct: true,
      score,
      tone: attemptNumber === 1 ? 'mint' : 'amber',
      direction: null,
      nearMiss: false,
      monthsOff: 0,
    };
  }
  const direction = targetMonth < guessMonth ? 'earlier' : 'later';
  const nearMiss = monthsOff <= cfg.monthNearMissWindow;
  if (attemptNumber >= cfg.maxMonthTries) {
    return {
      correct: false,
      score: 0,
      tone: 'coral',
      direction,
      nearMiss,
      monthsOff,
    };
  }
  return {
    correct: false,
    score: 0,
    tone: null,
    direction,
    nearMiss,
    monthsOff,
  };
}

export function scoreDayGuess(
  guessDay: number,
  targetDay: number,
  isBoss: boolean,
  difficulty: DifficultyMode = 'hard'
): {
  daysOff: number;
  score: number;
  tone: TumblerTone;
  callout: string;
} {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const daysOff = Math.abs(guessDay - targetDay);
  const maxPts = isBoss ? BOSS_DAY_MAX : STANDARD_DAY_MAX;
  const penalty = isBoss ? cfg.bossDayPenalty : cfg.standardDayPenalty;
  const score = daysOff === 0 ? maxPts : Math.max(0, maxPts - daysOff * penalty);

  let tone: TumblerTone = 'coral';
  if (daysOff === 0) tone = 'mint';
  else if (score > 0) tone = 'amber';

  let callout = `Off by ${daysOff} days`;
  if (daysOff === 0) callout = '🎯 EXACT LOCK!';
  else if (daysOff === 1) callout = '🔥 1 DAY OFF!';
  else if (daysOff <= 3) callout = `⚡ ONLY ${daysOff} DAYS OFF!`;
  else if (daysOff <= 7) callout = `Close — ${daysOff} days off`;

  return { daysOff, score, tone, callout };
}

export function getRankTitle(scoreOutOf5000: number): {
  title: string;
  emoji: string;
  label: string;
} {
  if (scoreOutOf5000 >= 4500) {
    return { title: 'Chronically Online', emoji: '🏆', label: 'Chronically Online 🏆' };
  }
  if (scoreOutOf5000 >= 3800) {
    return { title: 'Timeline Historian', emoji: '🧠', label: 'Timeline Historian 🧠' };
  }
  if (scoreOutOf5000 >= 3000) {
    return { title: 'Certified Scroller', emoji: '📱', label: 'Certified Scroller 📱' };
  }
  if (scoreOutOf5000 >= 2000) {
    return { title: 'Casual Observer', emoji: '👀', label: 'Casual Observer 👀' };
  }
  return { title: 'Living Under a Rock', emoji: '🪨', label: 'Living Under a Rock 🪨' };
}

export function computeDailyPar(rounds: TrendEntry[]): number {
  const standardByDiff: Record<number, number> = {
    1: 750,
    2: 675,
    3: 600,
    4: 525,
    5: 460,
  };
  const bossByDiff: Record<number, number> = {
    1: 1120,
    2: 1020,
    3: 940,
    4: 840,
    5: 750,
  };
  let raw = 0;
  rounds.forEach((r, idx) => {
    const isBoss = idx === 4;
    raw += isBoss ? (bossByDiff[r.difficulty] ?? 800) : (standardByDiff[r.difficulty] ?? 650);
  });
  return Math.round(raw / 25) * 25;
}

