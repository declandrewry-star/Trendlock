import type {
  DailyCompletionRecord,
  DecadeLabel,
  GauntletSession,
  PackId,
  PackProgressRecord,
  RoundProgress,
  TrendEntry,
  UserProfile,
} from '../types/game';
import { addDaysUTC, daysBetweenUTC, getDecadeFromDate } from './date';
import { calculateRoundXp, GAUNTLET_BONUS_XP } from './progression';
import { getRoundMaxScore, MAX_YEAR, MIN_YEAR } from './scoring';

export const STORAGE_KEY = 'trendlock_state_v1';

const PACK_IDS: PackId[] = [
  'memes-internet',
  'pop-culture-movies',
  'sports-gaming',
  'news-tech',
  'classics-2000s',
  'throwback-2010s',
  'era-2020s',
];

export function createDefaultProfile(): UserProfile {
  const packProgress = {} as Record<PackId, PackProgressRecord>;
  for (const id of PACK_IDS) {
    packProgress[id] = { completions: 0, bestScore: 0, lastScore: 0, seenIds: [] };
  }
  return {
    version: 1,
    difficulty: 'easy',
    hasCompletedTutorial: false,
    soundEnabled: true,
    career: {
      xp: 0,
      currentStreak: 0,
      maxStreak: 0,
      streakFreezes: 0,
      lastDailyCompletedDate: null,
      totalRoundsPlayed: 0,
      exactDayLocks: 0,
      firstTryYears: 0,
      totalDaysOffSum: 0,
      eraStats: {
        '2000s': { played: 0, totalScore: 0, maxPossibleScore: 0, totalDaysOff: 0 },
        '2010s': { played: 0, totalScore: 0, maxPossibleScore: 0, totalDaysOff: 0 },
        '2020s': { played: 0, totalScore: 0, maxPossibleScore: 0, totalDaysOff: 0 },
      },
    },
    dailyRecords: {},
    archiveRecords: {},
    activeSessions: {},
    packProgress,
    unlimited: {
      sessionStreak: 0,
      bestSessionStreak: 0,
      totalPlayed: 0,
      totalScore: 0,
      seenIds: [],
      eraFilter: 'all',
    },
  };
}

export function loadUserProfile(): UserProfile {
  const def = createDefaultProfile();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed !== 'object') return def;

    return {
      ...def,
      ...parsed,
      career: {
        ...def.career,
        ...(parsed.career || {}),
        eraStats: {
          ...def.career.eraStats,
          ...(parsed.career?.eraStats || {}),
        },
      },
      packProgress: {
        ...def.packProgress,
        ...(parsed.packProgress || {}),
      },
      unlimited: {
        ...def.unlimited,
        ...(parsed.unlimited || {}),
      },
      dailyRecords: parsed.dailyRecords || {},
      archiveRecords: parsed.archiveRecords || {},
      activeSessions: parsed.activeSessions || {},
    };
  } catch {
    return def;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function createInitialRoundProgress(
  trend: TrendEntry,
  roundIndex: number,
  isBoss: boolean
): RoundProgress {
  return {
    trendId: trend.id,
    roundIndex,
    isBoss,
    stage: 'year',
    yearGuesses: [],
    yearLocked: null,
    yearScore: 0,
    yearTone: null,
    yearDirectionHint: null,
    minValidYear: MIN_YEAR,
    maxValidYear: MAX_YEAR,
    eliminatedDecades: [],
    monthGuesses: [],
    monthLocked: null,
    monthScore: 0,
    monthTone: null,
    monthDirectionHint: null,
    minValidMonth: 1,
    maxValidMonth: 12,
    coTrendingRevealed: false,
    dayGuess: null,
    dayScore: 0,
    dayTone: null,
    daysOff: null,
    totalRoundScore: 0,
    completed: false,
  };
}

export function evaluateStreakOnVisit(
  profile: UserProfile,
  todayUTC: string
): { profile: UserProfile; freezeMessage: string | null } {
  const { lastDailyCompletedDate, currentStreak, streakFreezes } = profile.career;
  if (!lastDailyCompletedDate || currentStreak === 0) {
    return { profile, freezeMessage: null };
  }

  const gap = daysBetweenUTC(lastDailyCompletedDate, todayUTC);
  if (gap <= 1) {
    return { profile, freezeMessage: null };
  }

  if (gap === 2 && streakFreezes >= 1) {
    const preservedStreak = currentStreak;
    const yesterday = addDaysUTC(todayUTC, -1);
    const updated: UserProfile = {
      ...profile,
      career: {
        ...profile.career,
        streakFreezes: streakFreezes - 1,
        lastDailyCompletedDate: yesterday,
      },
    };
    return {
      profile: updated,
      freezeMessage: `❄️ Streak Freeze saved your ${preservedStreak}-day streak!`,
    };
  }

  // Missed >= 2 days or missed 1 day with 0 freezes
  return {
    profile: {
      ...profile,
      career: {
        ...profile.career,
        currentStreak: 0,
      },
    },
    freezeMessage: null,
  };
}

export function applyRoundStatsToCareer(
  career: UserProfile['career'],
  trend: TrendEntry,
  round: RoundProgress
): UserProfile['career'] {
  const decade: DecadeLabel = getDecadeFromDate(trend.date);
  const prevEra = career.eraStats[decade];
  const daysOff = round.daysOff ?? 0;
  const maxPossible = getRoundMaxScore(round.isBoss);

  return {
    ...career,
    xp: career.xp + calculateRoundXp(round.totalRoundScore),
    totalRoundsPlayed: career.totalRoundsPlayed + 1,
    exactDayLocks: career.exactDayLocks + (daysOff === 0 ? 1 : 0),
    firstTryYears:
      career.firstTryYears +
      (round.yearScore > 0 && round.yearGuesses.length === 1 ? 1 : 0),
    totalDaysOffSum: career.totalDaysOffSum + daysOff,
    eraStats: {
      ...career.eraStats,
      [decade]: {
        played: prevEra.played + 1,
        totalScore: prevEra.totalScore + round.totalRoundScore,
        maxPossibleScore: prevEra.maxPossibleScore + maxPossible,
        totalDaysOff: prevEra.totalDaysOff + daysOff,
      },
    },
  };
}

export function recordGauntletCompletion(
  profile: UserProfile,
  session: GauntletSession,
  todayUTC: string
): {
  profile: UserProfile;
  earnedFreeze: boolean;
  xpEarned: number;
} {
  const { profile: evaluated } = evaluateStreakOnVisit(profile, todayUTC);
  let career = { ...evaluated.career };
  let xpEarned = 0;

  if (!session.xpAwarded) {
    xpEarned += GAUNTLET_BONUS_XP;
    career.xp += GAUNTLET_BONUS_XP;
  }

  const record: DailyCompletionRecord = {
    date: session.dateLabel || todayUTC,
    dayNumber: session.dayNumber ?? 1,
    difficulty: session.difficulty,
    totalScore: session.totalScore,
    dailyPar: session.dailyPar,
    roundSummaries: session.rounds.map((r, idx) => {
      const t = session.trends[idx];
      return {
        trendId: t.id,
        title: t.title,
        date: t.date,
        yearTone: r.yearTone ?? 'coral',
        monthTone: r.monthTone ?? 'coral',
        dayTone: r.dayTone ?? 'coral',
        yearGuessesCount: r.yearGuesses.length,
        monthGuessesCount: r.monthGuesses.length,
        daysOff: r.daysOff ?? 0,
        score: r.totalRoundScore,
        decade: getDecadeFromDate(t.date),
        category: t.category,
      };
    }),
    completedAt: new Date().toISOString(),
  };

  let earnedFreeze = false;

  if (session.mode === 'daily') {
    const targetDate = session.dateLabel || todayUTC;
    const recordKey = session.difficulty ? `${targetDate}:${session.difficulty}` : targetDate;
    const alreadyCountedStreakToday = career.lastDailyCompletedDate === todayUTC;
    const alreadyRecorded = Boolean(evaluated.dailyRecords[recordKey]);
    if (!alreadyRecorded && !alreadyCountedStreakToday && targetDate === todayUTC) {
      const yesterday = addDaysUTC(todayUTC, -1);
      const nextStreak =
        career.lastDailyCompletedDate === yesterday
          ? career.currentStreak + 1
          : 1;
      career.currentStreak = nextStreak;
      career.maxStreak = Math.max(career.maxStreak, nextStreak);
      career.lastDailyCompletedDate = todayUTC;

      if (nextStreak > 0 && nextStreak % 3 === 0 && career.streakFreezes < 2) {
        career.streakFreezes = Math.min(2, career.streakFreezes + 1);
        earnedFreeze = true;
      }
    }

    const nextSessions = { ...evaluated.activeSessions };
    nextSessions[session.key] = {
      ...session,
      completed: true,
      xpAwarded: true,
      completedAt: record.completedAt,
    };

    return {
      profile: {
        ...evaluated,
        career,
        dailyRecords: {
          ...evaluated.dailyRecords,
          [recordKey]: record,
        },
        activeSessions: nextSessions,
      },
      earnedFreeze,
      xpEarned,
    };
  }

  if (session.mode === 'archive') {
    const targetDate = session.dateLabel || session.key;
    const recordKey = session.difficulty ? `${targetDate}:${session.difficulty}` : targetDate;
    const nextSessions = { ...evaluated.activeSessions };
    nextSessions[session.key] = {
      ...session,
      completed: true,
      xpAwarded: true,
      completedAt: record.completedAt,
    };
    // Archive NEVER modifies live Daily Streak or Freezes
    return {
      profile: {
        ...evaluated,
        career,
        archiveRecords: {
          ...evaluated.archiveRecords,
          [recordKey]: record,
        },
        activeSessions: nextSessions,
      },
      earnedFreeze: false,
      xpEarned,
    };
  }

  // Pack mode
  const packId = session.packId;
  const nextPackProgress = { ...evaluated.packProgress };
  if (packId) {
    const prev = nextPackProgress[packId];
    nextPackProgress[packId] = {
      ...prev,
      completions: prev.completions + 1,
      bestScore: Math.max(prev.bestScore, session.totalScore),
      lastScore: session.totalScore,
    };
  }

  return {
    profile: {
      ...evaluated,
      career,
      packProgress: nextPackProgress,
    },
    earnedFreeze: false,
    xpEarned,
  };
}
