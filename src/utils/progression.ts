import type { CareerStats, DecadeLabel } from '../types/game';

export const CAREER_TITLES: readonly string[] = [
  'Dial-Up Rookie',        // Lv 1
  'Forum Lurker',           // Lv 2
  'Casual Scroller',        // Lv 3
  'Link Sharer',            // Lv 4
  'Flash Player Fan',       // Lv 5
  'Blogosphere Regular',    // Lv 6
  'Trend Spotter',          // Lv 7
  'Hashtag Hunter',         // Lv 8
  'Viral Tracker',          // Lv 9
  'Timeline Detective',     // Lv 10
  'Meme Connoisseur',       // Lv 11
  'Culture Watcher',        // Lv 12
  'Algorithm Whisperer',    // Lv 13
  'Meme Archaeologist',     // Lv 14
  'Clip Collector',         // Lv 15
  'Timestamp Keeper',       // Lv 16
  'Lore Master',            // Lv 17
  'Chronicle Keeper',       // Lv 18
  'Vault Specialist',       // Lv 19
  'Zeitgeist Analyst',      // Lv 20
  'Chronically Online',     // Lv 21
  'Epoch Decoder',          // Lv 22
  'Internet Polymath',      // Lv 23
  'Living Wayback Machine', // Lv 24
  'Grand Archivist',        // Lv 25
];

// Cumulative XP thresholds for Levels 1..25
export const LEVEL_THRESHOLDS: readonly number[] = Array.from({ length: 25 }, (_, i) => {
  if (i === 0) return 0;
  // Smooth curve: Lv 2 = 250 XP, Lv 5 = 1,700 XP, Lv 10 = 6,750 XP, Lv 25 = 42,000 XP
  return Math.round(70 * i * i + 110 * i);
});

export interface LevelProgress {
  level: number;
  title: string;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number | null;
  progressPct: number;
  isMaxLevel: boolean;
}

export function getLevelProgress(xp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (safeXp >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
      break;
    }
  }
  const idx = level - 1;
  const currentThreshold = LEVEL_THRESHOLDS[idx];
  const nextThreshold = level < 25 ? LEVEL_THRESHOLDS[idx + 1] : null;
  const progressPct =
    nextThreshold === null
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(((safeXp - currentThreshold) / (nextThreshold - currentThreshold)) * 100)
          )
        );

  return {
    level,
    title: CAREER_TITLES[idx] ?? 'Grand Archivist',
    xp: safeXp,
    currentLevelXp: currentThreshold,
    nextLevelXp: nextThreshold,
    progressPct,
    isMaxLevel: level === 25,
  };
}

export function calculateRoundXp(roundScore: number): number {
  return Math.round(roundScore / 10) + 25;
}

export const GAUNTLET_BONUS_XP = 100;

export interface TimeSenseInsights {
  strongestEra: DecadeLabel | null;
  avgDaysOff: number | null;
  exactLocks: number;
  firstTryYearPct: number;
  eraBreakdown: {
    decade: DecadeLabel;
    played: number;
    accuracyPct: number;
    avgDaysOff: number | null;
  }[];
}

export function computeTimeSenseInsights(career: CareerStats): TimeSenseInsights {
  const decades: DecadeLabel[] = ['2000s', '2010s', '2020s'];
  const eraBreakdown = decades.map((decade) => {
    const stat = career.eraStats[decade];
    const accuracyPct =
      stat.maxPossibleScore > 0
        ? Math.round((stat.totalScore / stat.maxPossibleScore) * 100)
        : 0;
    const avgDaysOff =
      stat.played > 0 ? Number((stat.totalDaysOff / stat.played).toFixed(1)) : null;
    return { decade, played: stat.played, accuracyPct, avgDaysOff };
  });

  const playedEras = eraBreakdown.filter((e) => e.played > 0);
  playedEras.sort((a, b) => b.accuracyPct - a.accuracyPct || b.played - a.played);

  const avgDaysOff =
    career.totalRoundsPlayed > 0
      ? Number((career.totalDaysOffSum / career.totalRoundsPlayed).toFixed(1))
      : null;

  const firstTryYearPct =
    career.totalRoundsPlayed > 0
      ? Math.round((career.firstTryYears / career.totalRoundsPlayed) * 100)
      : 0;

  return {
    strongestEra: playedEras[0]?.decade ?? null,
    avgDaysOff,
    exactLocks: career.exactDayLocks,
    firstTryYearPct,
    eraBreakdown,
  };
}
