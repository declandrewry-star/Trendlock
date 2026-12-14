import { describe, expect, it } from 'vitest';
import type { GauntletSession, TrendEntry } from '../src/types/game';
import {
  createDefaultProfile,
  createInitialRoundProgress,
  evaluateStreakOnVisit,
  recordGauntletCompletion,
} from '../src/utils/storage';

function makeDummySession(
  mode: 'daily' | 'archive',
  dateLabel: string
): GauntletSession {
  const trends: TrendEntry[] = [1, 2, 2, 3, 4].map((d, i) => ({
    id: `t-${dateLabel}-${i}`,
    title: `Trend ${i}`,
    date: `201${i}-04-12`,
    category: 'Memes & Internet',
    difficulty: d as TrendEntry['difficulty'],
    coTrending: ['Topic One', 'Topic Two'],
    blurb: 'A dummy trend entry for retention testing.',
  }));
  return {
    mode,
    key: `${mode}:${dateLabel}`,
    dateLabel,
    dayNumber: 1,
    trends,
    currentRoundIndex: 4,
    rounds: trends.map((t, idx) => ({
      ...createInitialRoundProgress(t, idx, idx === 4),
      completed: true,
      totalRoundScore: 700,
      yearTone: 'mint',
      monthTone: 'amber',
      dayTone: 'amber',
      daysOff: 2,
    })),
    completed: true,
    totalScore: 3500,
    dailyPar: 3300,
    xpAwarded: false,
    startedAt: new Date().toISOString(),
  };
}

describe('streak, streak freeze & archive isolation', () => {
  it('increments streak daily and earns 1 Streak Freeze every 3 consecutive days (max 2)', () => {
    let profile = createDefaultProfile();
    const dates = [
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ];

    dates.forEach((d, idx) => {
      const res = recordGauntletCompletion(profile, makeDummySession('daily', d), d);
      profile = res.profile;
      expect(profile.career.currentStreak).toBe(idx + 1);
      if (idx + 1 === 3 || idx + 1 === 6) {
        expect(res.earnedFreeze).toBe(true);
      } else {
        expect(res.earnedFreeze).toBe(false);
      }
    });

    expect(profile.career.currentStreak).toBe(9);
    expect(profile.career.maxStreak).toBe(9);
    expect(profile.career.streakFreezes).toBe(2); // capped at 2
  });

  it('auto-consumes 1 Streak Freeze when exactly 1 UTC day is missed', () => {
    let profile = createDefaultProfile();
    profile.career.currentStreak = 4;
    profile.career.maxStreak = 4;
    profile.career.streakFreezes = 1;
    profile.career.lastDailyCompletedDate = '2026-12-14';

    // Miss 2026-12-15, visit on 2026-12-16 (gap = 2)
    const { profile: afterVisit, freezeMessage } = evaluateStreakOnVisit(
      profile,
      '2026-12-16'
    );
    expect(freezeMessage).toContain('Streak Freeze saved your 4-day streak!');
    expect(afterVisit.career.streakFreezes).toBe(0);
    expect(afterVisit.career.currentStreak).toBe(4);
    expect(afterVisit.career.lastDailyCompletedDate).toBe('2026-12-15');

    // Completing 2026-12-16 advances streak to 5
    const afterComplete = recordGauntletCompletion(
      afterVisit,
      makeDummySession('daily', '2026-12-16'),
      '2026-12-16'
    );
    expect(afterComplete.profile.career.currentStreak).toBe(5);
  });

  it('resets streak when 2+ UTC days are missed even if holding a freeze', () => {
    const profile = createDefaultProfile();
    profile.career.currentStreak = 6;
    profile.career.streakFreezes = 2;
    profile.career.lastDailyCompletedDate = '2026-12-14';

    const { profile: afterVisit, freezeMessage } = evaluateStreakOnVisit(
      profile,
      '2026-12-17'
    );
    expect(freezeMessage).toBeNull();
    expect(afterVisit.career.currentStreak).toBe(0);
    expect(afterVisit.career.streakFreezes).toBe(2);
  });

  it('never alters live Daily Streak or Freezes when completing an Archive puzzle', () => {
    const profile = createDefaultProfile();
    profile.career.currentStreak = 2;
    profile.career.maxStreak = 2;
    profile.career.streakFreezes = 1;
    profile.career.lastDailyCompletedDate = '2026-12-14';
    const initialXp = profile.career.xp;

    const res = recordGauntletCompletion(
      profile,
      makeDummySession('archive', '2026-12-01'),
      '2026-12-14'
    );

    expect(res.profile.career.currentStreak).toBe(2);
    expect(res.profile.career.maxStreak).toBe(2);
    expect(res.profile.career.streakFreezes).toBe(1);
    expect(res.profile.career.lastDailyCompletedDate).toBe('2026-12-14');
    expect(res.profile.career.xp).toBeGreaterThan(initialXp);
    expect(res.profile.archiveRecords['2026-12-01']).toBeDefined();
  });
});
