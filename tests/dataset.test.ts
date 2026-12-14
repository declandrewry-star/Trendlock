import { describe, expect, it } from 'vitest';
import type { TrendEntry } from '../src/types/game';
import trendsRaw from '../src/data/trends.json';

const trends = trendsRaw as TrendEntry[];

const VALID_CATEGORIES = new Set([
  'Memes & Internet',
  'Pop Culture & Movies',
  'Sports & Gaming',
  'News & Tech',
]);

describe('compiled historical dataset integrity (2000-2026)', () => {
  it('contains at least 1,000 verified entries across all 27 years (2000-2026)', () => {
    expect(trends.length).toBeGreaterThanOrEqual(1000);

    const byYear = new Map<number, number>();
    for (const t of trends) {
      const y = Number(t.date.slice(0, 4));
      byYear.set(y, (byYear.get(y) ?? 0) + 1);
    }

    for (let year = 2000; year <= 2026; year++) {
      const count = byYear.get(year) ?? 0;
      expect(count).toBeGreaterThanOrEqual(38);
      expect(count).toBeLessThanOrEqual(42);
    }
  });

  it('has unique IDs, unique titles, valid dates <= 2026-12-13, and zero spoilers', () => {
    const ids = new Set<string>();
    const titles = new Set<string>();
    const yearSpoiler = /\b20[0-2][0-9]\b/;
    const fullMonth =
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/i;

    for (const t of trends) {
      expect(ids.has(t.id)).toBe(false);
      ids.add(t.id);

      const norm = t.title.trim().toLowerCase();
      expect(titles.has(norm)).toBe(false);
      titles.add(norm);

      expect(yearSpoiler.test(t.title)).toBe(false);
      expect(t.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(t.date <= '2026-12-13').toBe(true);
      expect(t.date >= '2000-01-01').toBe(true);

      const [y, m, d] = t.date.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      expect(dt.getUTCFullYear()).toBe(y);
      expect(dt.getUTCMonth()).toBe(m - 1);
      expect(dt.getUTCDate()).toBe(d);

      expect(VALID_CATEGORIES.has(t.category)).toBe(true);
      expect([1, 2, 3, 4, 5]).toContain(t.difficulty);

      expect(t.coTrending).toHaveLength(2);
      for (const clue of t.coTrending) {
        expect(clue.trim().length).toBeGreaterThanOrEqual(3);
        expect(yearSpoiler.test(clue)).toBe(false);
        expect(fullMonth.test(clue)).toBe(false);
      }

      expect(t.blurb.trim().length).toBeGreaterThanOrEqual(18);
    }
  });
});
