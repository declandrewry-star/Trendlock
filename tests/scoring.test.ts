import { describe, expect, it } from 'vitest';
import { getCalendarMatrix, getDaysInMonth } from '../src/utils/date';
import {
  computeDailyPar,
  getRankTitle,
  pickDecadeToEliminate,
  scoreDayGuess,
  scoreMonthGuess,
  scoreYearGuess,
} from '../src/utils/scoring';
import type { TrendEntry } from '../src/types/game';

describe('scoring & calendar precision', () => {
  it('scores Standard Round (Rounds 1-4) year, month, and day accurately', () => {
    expect(scoreYearGuess(2015, 2015, 1, false)).toMatchObject({
      correct: true,
      score: 350,
      tone: 'mint',
    });
    expect(scoreYearGuess(2015, 2015, 2, false)).toMatchObject({
      correct: true,
      score: 250,
      tone: 'amber',
    });
    expect(scoreYearGuess(2015, 2015, 3, false)).toMatchObject({
      correct: true,
      score: 150,
      tone: 'amber',
    });
    // 3rd try miss awards proximity points (150 - 1*25 = 125)
    expect(scoreYearGuess(2014, 2015, 3, false)).toMatchObject({
      correct: false,
      score: 125,
      tone: 'amber',
      nearMiss: true,
    });
    // Far 3rd try miss floors at 0 pts (coral)
    expect(scoreYearGuess(2005, 2015, 3, false)).toMatchObject({
      correct: false,
      score: 0,
      tone: 'coral',
      nearMiss: false,
    });

    // Decade elimination: 1st wrong eliminates 1 wrong decade, 2nd eliminates the other wrong decade
    const elim1 = pickDecadeToEliminate(2004, 2015, []);
    expect(elim1).toBe('2000s');
    const elim2 = pickDecadeToEliminate(2012, 2015, [elim1!]);
    expect(elim2).toBe('2020s');
    expect(pickDecadeToEliminate(2014, 2015, [elim1!, elim2!])).toBeNull();

    expect(scoreMonthGuess(2, 2, 1, false)).toMatchObject({
      correct: true,
      score: 275,
      tone: 'mint',
    });
    expect(scoreMonthGuess(2, 2, 2, false)).toMatchObject({
      correct: true,
      score: 175,
      tone: 'amber',
    });
    expect(scoreMonthGuess(3, 2, 2, false)).toMatchObject({
      correct: false,
      score: 0,
      tone: 'coral',
    });

    expect(scoreDayGuess(27, 27, false)).toMatchObject({
      daysOff: 0,
      score: 275,
      tone: 'mint',
    });
    expect(scoreDayGuess(25, 27, false)).toMatchObject({
      daysOff: 2,
      score: 235,
      tone: 'amber',
    });
    expect(scoreDayGuess(1, 27, false)).toMatchObject({
      daysOff: 26,
      score: 0,
      tone: 'coral',
    });
  });

  it('scores Boss Round (Round 5) up to 1,400 points accurately', () => {
    expect(scoreYearGuess(2020, 2020, 1, true).score).toBe(500);
    expect(scoreYearGuess(2020, 2020, 2, true).score).toBe(375);
    expect(scoreYearGuess(2020, 2020, 3, true).score).toBe(225);
    expect(scoreYearGuess(2022, 2020, 3, true)).toMatchObject({
      correct: false,
      score: 145,
      tone: 'amber',
    });
    expect(scoreYearGuess(2010, 2020, 3, true)).toMatchObject({
      correct: false,
      score: 0,
      tone: 'coral',
    });

    expect(scoreMonthGuess(7, 7, 1, true).score).toBe(450);
    expect(scoreMonthGuess(7, 7, 2, true).score).toBe(275);

    expect(scoreDayGuess(10, 10, true).score).toBe(450);
    expect(scoreDayGuess(12, 10, true)).toMatchObject({
      daysOff: 2,
      score: 390,
      tone: 'amber',
    });
    expect(scoreDayGuess(30, 10, true)).toMatchObject({
      daysOff: 20,
      score: 0,
      tone: 'coral',
    });
  });

  it('handles leap years and Sun-Sat calendar offsets accurately', () => {
    expect(getDaysInMonth(2000, 2)).toBe(29);
    expect(getDaysInMonth(2004, 2)).toBe(29);
    expect(getDaysInMonth(2020, 2)).toBe(29);
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2021, 2)).toBe(28);
    expect(getDaysInMonth(2026, 2)).toBe(28);

    // February 2024 started on Thursday (index 4: Sun=0, Mon=1, Tue=2, Wed=3, Thu=4)
    const feb2024 = getCalendarMatrix(2024, 2);
    expect(feb2024[0]).toEqual([null, null, null, null, 1, 2, 3]);
    expect(feb2024.flat().filter(Boolean).length).toBe(29);
  });

  it('returns correct rank titles and realistic deterministic Daily Par', () => {
    expect(getRankTitle(4600).label).toBe('Chronically Online 🏆');
    expect(getRankTitle(3800).label).toBe('Timeline Historian 🧠');
    expect(getRankTitle(3100).label).toBe('Certified Scroller 📱');
    expect(getRankTitle(2200).label).toBe('Casual Observer 👀');
    expect(getRankTitle(1500).label).toBe('Living Under a Rock 🪨');

    const sampleRounds: TrendEntry[] = [1, 2, 2, 3, 4].map((diff, i) => ({
      id: `id-${i}`,
      title: `Title ${i}`,
      date: `201${i}-05-10`,
      category: 'Memes & Internet',
      difficulty: diff as TrendEntry['difficulty'],
      coTrending: ['Clue A', 'Clue B'],
      blurb: 'Sample blurb for par calculation.',
    }));
    const par = computeDailyPar(sampleRounds);
    expect(par).toBeGreaterThanOrEqual(2500);
    expect(par).toBeLessThanOrEqual(4200);
    expect(par % 25).toBe(0);
  });

  it('applies Easy, Medium, and Hard difficulty rules accurately', () => {
    // Easy: 3 month tries, ±2 month yellow window, gentler day penalty (-12/day)
    expect(scoreMonthGuess(4, 2, 1, false, 'easy')).toMatchObject({
      correct: false,
      nearMiss: true,
      tone: null,
    });
    expect(scoreMonthGuess(2, 2, 3, false, 'easy')).toMatchObject({
      correct: true,
      score: 125,
      tone: 'amber',
    });
    expect(scoreDayGuess(15, 25, false, 'easy').score).toBe(155); // 275 - 10*12

    // Medium: 3 month tries, ±1 month yellow window, -15/day penalty
    expect(scoreMonthGuess(4, 2, 1, false, 'medium').nearMiss).toBe(false);
    expect(scoreMonthGuess(3, 2, 1, false, 'medium').nearMiss).toBe(true);
    expect(scoreDayGuess(15, 25, false, 'medium').score).toBe(125); // 275 - 10*15

    // Easy decade elimination only uses 2010s & 2020s
    expect(pickDecadeToEliminate(2015, 2022, [], 'easy')).toBe('2010s');
    expect(pickDecadeToEliminate(2020, 2022, ['2010s'], 'easy')).toBeNull();
  });
});
