import { describe, expect, it } from 'vitest';
import { addDaysUTC, getDecadeFromDate } from '../src/utils/date';
import {
  EPOCH_DATE,
  filterTrendsByDifficulty,
  getDailyPuzzleForDate,
  getDailyPuzzleForDifficulty,
  getFullDailySchedule,
  getTomorrowTeaser,
} from '../src/utils/dailyScheduler';
import type { TrendEntry } from '../src/types/game';
import trendsRaw from '../src/data/trends.json';

const trends = trendsRaw as TrendEntry[];

describe('daily scheduler invariants & append safety', () => {
  it('schedules 200+ consecutive unique Daily 5 gauntlets with zero repeats', () => {
    const schedule = getFullDailySchedule(trends);
    expect(schedule.length).toBeGreaterThanOrEqual(200);

    const seenIds = new Set<string>();
    for (let dayIdx = 0; dayIdx < 200; dayIdx++) {
      const rounds = schedule[dayIdx];
      expect(rounds).toHaveLength(5);

      // Zero duplicates across all 200 days
      for (const r of rounds) {
        expect(seenIds.has(r.id)).toBe(false);
        seenIds.add(r.id);
      }

      // Boss round always Round 5
      expect(rounds[4].difficulty).toBeGreaterThanOrEqual(4);
      for (let i = 0; i < 4; i++) {
        expect(rounds[i].difficulty).toBeLessThanOrEqual(3);
      }

      // All 3 decades represented in every day
      const decades = new Set(rounds.map((r) => getDecadeFromDate(r.date)));
      expect(decades.size).toBe(3);

      // No back-to-back identical years or categories
      for (let i = 0; i < 4; i++) {
        expect(rounds[i].date.slice(0, 4)).not.toBe(rounds[i + 1].date.slice(0, 4));
        expect(rounds[i].category).not.toBe(rounds[i + 1].category);
      }
    }
  });

  it('is 100% append-safe when future season blocks are added', () => {
    const extended: TrendEntry[] = [
      ...trends,
      ...trends.slice(0, 200).map((t, i) => ({
        ...t,
        id: `exp-${i}-${t.id}`,
        title: `Expansion ${i}: ${t.title}`,
      })),
    ];

    for (let day = 0; day < 200; day++) {
      const dateStr = addDaysUTC(EPOCH_DATE, day);
      const orig = getDailyPuzzleForDate(dateStr, trends);
      const afterAppend = getDailyPuzzleForDate(dateStr, extended);
      expect(afterAppend.rounds.map((r) => r.id)).toEqual(
        orig.rounds.map((r) => r.id)
      );
    }
  });

  it('maps pre-launch Archive 30-day window without colliding with live Days #1..#180', () => {
    const liveIds = new Set<string>();
    for (let d = 0; d < 180; d++) {
      const p = getDailyPuzzleForDate(addDaysUTC(EPOCH_DATE, d), trends);
      p.rounds.forEach((r) => liveIds.add(r.id));
    }

    for (let back = 1; back <= 30; back++) {
      const archiveDate = addDaysUTC(EPOCH_DATE, -back);
      const p = getDailyPuzzleForDate(archiveDate, trends);
      expect(p.isPreLaunchVault).toBe(true);
      expect(p.rounds).toHaveLength(5);
      for (const r of p.rounds) {
        expect(liveIds.has(r.id)).toBe(false);
      }
    }
  });

  it('produces a non-spoiler tomorrow teaser matching tomorrow Boss Round', () => {
    const teaser = getTomorrowTeaser(EPOCH_DATE, trends);
    const tomorrow = getDailyPuzzleForDate(addDaysUTC(EPOCH_DATE, 1), trends);
    expect(teaser.category).toBe(tomorrow.rounds[4].category);
    expect(teaser.decade).toBe(getDecadeFromDate(tomorrow.rounds[4].date));
    expect(teaser.unlockDate).toBe(addDaysUTC(EPOCH_DATE, 1));
  });

  it('curates younger-base Easy (2012-2026) and Medium daily puzzles cleanly', () => {
    const easyPool = filterTrendsByDifficulty(trends, 'easy');
    const mediumPool = filterTrendsByDifficulty(trends, 'medium');
    expect(easyPool.length).toBeGreaterThanOrEqual(200);
    expect(mediumPool.length).toBeGreaterThanOrEqual(500);

    const easyDay = getDailyPuzzleForDifficulty(EPOCH_DATE, trends, 'easy');
    expect(easyDay.rounds).toHaveLength(5);
    for (const r of easyDay.rounds) {
      expect(Number(r.date.slice(0, 4))).toBeGreaterThanOrEqual(2012);
      expect(r.difficulty).toBeLessThanOrEqual(2);
    }

    const medDay = getDailyPuzzleForDifficulty(EPOCH_DATE, trends, 'medium');
    expect(medDay.rounds).toHaveLength(5);
    for (const r of medDay.rounds) {
      expect(r.difficulty).toBeLessThanOrEqual(3);
    }
  });
});
