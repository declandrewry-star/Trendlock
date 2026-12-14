import type {
  DecadeLabel,
  DifficultyMode,
  EraFilter,
  PackDefinition,
  PackId,
  TrendEntry,
} from '../types/game';
import { daysBetweenUTC, getDecadeFromDate } from './date';

export const EPOCH_DATE = '2026-12-14';
export const SEASON_SIZE = 200;
export const ROUNDS_PER_DAY = 5;
export const ARCHIVE_DAYS_LIMIT = 30;

export const THEMED_PACKS: PackDefinition[] = [
  {
    id: 'memes-internet',
    title: 'Memes & Internet',
    subtitle: 'Viral tweets, TikToks, forums & chaos',
    accent: 'mint',
    filterType: 'category',
    filterValue: 'Memes & Internet',
  },
  {
    id: 'pop-culture-movies',
    title: 'Pop Culture & Movies',
    subtitle: 'Blockbusters, albums, award shockers',
    accent: 'mint',
    filterType: 'category',
    filterValue: 'Pop Culture & Movies',
  },
  {
    id: 'sports-gaming',
    title: 'Sports & Gaming',
    subtitle: 'Championships, launches, esports peaks',
    accent: 'mint',
    filterType: 'category',
    filterValue: 'Sports & Gaming',
  },
  {
    id: 'news-tech',
    title: 'News & Tech',
    subtitle: 'Keynotes, launches & global headlines',
    accent: 'mint',
    filterType: 'category',
    filterValue: 'News & Tech',
  },
  {
    id: 'classics-2000s',
    title: '2000s Classics',
    subtitle: 'Flip phones, early YouTube & Flash era',
    accent: 'amber',
    filterType: 'decade',
    filterValue: '2000s',
  },
  {
    id: 'throwback-2010s',
    title: '2010s Throwback',
    subtitle: 'Vine, Tumblr, peak Twitter & streaming',
    accent: 'amber',
    filterType: 'decade',
    filterValue: '2010s',
  },
  {
    id: 'era-2020s',
    title: '2020s Era',
    subtitle: 'Reels, AI breakthroughs & recent virality',
    accent: 'amber',
    filterType: 'decade',
    filterValue: '2020s',
  },
];

export function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(arr: readonly T[], seedStr: string): T[] {
  const copy = [...arr];
  const rand = mulberry32(hashString(seedStr));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function entryYear(e: TrendEntry): number {
  return Number(e.date.slice(0, 4));
}

function countDecades(items: TrendEntry[]): Set<DecadeLabel> {
  return new Set(items.map((i) => getDecadeFromDate(i.date)));
}

function orderFiveRounds(fourStd: TrendEntry[], boss: TrendEntry): TrendEntry[] | null {
  // Find a permutation of fourStd sorted easiest->harder (or minimal difficulty inversions if needed)
  // with zero adjacent identical years or categories (including against boss at index 4)
  const perms: TrendEntry[][] = [];
  function permute(cur: TrendEntry[], rem: TrendEntry[]) {
    if (rem.length === 0) {
      perms.push(cur);
      return;
    }
    for (let i = 0; i < rem.length; i++) {
      const next = rem[i];
      if (cur.length > 0) {
        const prev = cur[cur.length - 1];
        if (entryYear(prev) === entryYear(next) || prev.category === next.category) continue;
      }
      if (cur.length === 3) {
        if (entryYear(next) === entryYear(boss) || next.category === boss.category) continue;
      }
      permute([...cur, next], [...rem.slice(0, i), ...rem.slice(i + 1)]);
    }
  }
  permute([], fourStd);
  if (perms.length === 0) return null;

  // Score permutations so ascending difficulty is preferred strongly
  perms.sort((a, b) => {
    const invA =
      (a[0].difficulty > a[1].difficulty ? 1 : 0) +
      (a[1].difficulty > a[2].difficulty ? 1 : 0) +
      (a[2].difficulty > a[3].difficulty ? 1 : 0);
    const invB =
      (b[0].difficulty > b[1].difficulty ? 1 : 0) +
      (b[1].difficulty > b[2].difficulty ? 1 : 0) +
      (b[2].difficulty > b[3].difficulty ? 1 : 0);
    if (invA !== invB) return invA - invB;
    return a[0].difficulty - b[0].difficulty;
  });
  return [...perms[0], boss];
}

function isValidDayGroup(group: TrendEntry[]): boolean {
  if (group.length !== ROUNDS_PER_DAY) return false;
  if (countDecades(group).size < 3) return false;
  for (let i = 0; i < group.length - 1; i++) {
    if (entryYear(group[i]) === entryYear(group[i + 1])) return false;
    if (group[i].category === group[i + 1].category) return false;
  }
  return true;
}

const PERMS_4: readonly [number, number, number, number][] = [
  [0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3], [0, 2, 3, 1], [0, 3, 1, 2], [0, 3, 2, 1],
  [1, 0, 2, 3], [1, 0, 3, 2], [1, 2, 0, 3], [1, 2, 3, 0], [1, 3, 0, 2], [1, 3, 2, 0],
  [2, 0, 1, 3], [2, 0, 3, 1], [2, 1, 0, 3], [2, 1, 3, 0], [2, 3, 0, 1], [2, 3, 1, 0],
  [3, 0, 1, 2], [3, 0, 2, 1], [3, 1, 0, 2], [3, 1, 2, 0], [3, 2, 0, 1], [3, 2, 1, 0],
];

function dayPenalty(std: TrendEntry[], boss: TrendEntry, targetDecades = 3): number {
  const all = [std[0], std[1], std[2], std[3], boss];
  const missingDecades = Math.max(0, targetDecades - countDecades(all).size);

  let minAdjConflicts = Infinity;
  for (let p = 0; p < PERMS_4.length; p++) {
    const [i0, i1, i2, i3] = PERMS_4[p];
    const a = std[i0];
    const b = std[i1];
    const c = std[i2];
    const d = std[i3];
    let conflicts = 0;
    if (entryYear(a) === entryYear(b)) conflicts++;
    if (a.category === b.category) conflicts++;
    if (entryYear(b) === entryYear(c)) conflicts++;
    if (b.category === c.category) conflicts++;
    if (entryYear(c) === entryYear(d)) conflicts++;
    if (c.category === d.category) conflicts++;
    if (entryYear(d) === entryYear(boss)) conflicts++;
    if (d.category === boss.category) conflicts++;
    if (conflicts < minAdjConflicts) {
      minAdjConflicts = conflicts;
      if (minAdjConflicts === 0) break;
    }
  }

  if (missingDecades === 0 && minAdjConflicts === 0) return 0;

  const catCounts = new Map<string, number>();
  const yearCounts = new Map<number, number>();
  for (const e of all) {
    catCounts.set(e.category, (catCounts.get(e.category) ?? 0) + 1);
    const y = entryYear(e);
    yearCounts.set(y, (yearCounts.get(y) ?? 0) + 1);
  }
  let excessRepeats = 0;
  for (const count of catCounts.values()) {
    if (count > 2) excessRepeats += count - 2;
  }
  for (const count of yearCounts.values()) {
    if (count > 2) excessRepeats += count - 2;
  }

  return missingDecades * 100 + minAdjConflicts * 10 + excessRepeats * 2;
}

/**
 * Deterministically partitions a 200-item Season block (160 std + 40 boss, or partial tail)
 * into unique 5-round Daily gauntlets with zero repeats, all 3 decades represented,
 * easiest->harder standard rounds, Boss Round 5, and no adjacent identical years/categories.
 */
export function buildSeasonSchedule(
  seasonEntries: TrendEntry[],
  seasonIndex: number
): TrendEntry[][] {
  const rand = mulberry32(hashString(`trendlock-schedule-season-${seasonIndex}-v1`));
  const standards = seededShuffle(
    seasonEntries.filter((e) => e.difficulty <= 3),
    `std-s${seasonIndex}`
  );
  const bosses = seededShuffle(
    seasonEntries.filter((e) => e.difficulty >= 4),
    `boss-s${seasonIndex}`
  );

  const numDays = Math.min(Math.floor(standards.length / 4), bosses.length);
  if (numDays === 0) return [];

  // Buckets of standard entries by decade for balanced dealing
  const stdByDecade: Record<DecadeLabel, TrendEntry[]> = {
    '2000s': [],
    '2010s': [],
    '2020s': [],
  };
  for (const s of standards.slice(0, numDays * 4)) {
    stdByDecade[getDecadeFromDate(s.date)].push(s);
  }

  // Initial greedy assignment per day ensuring all 3 decades are present
  const dayBuckets: { std: TrendEntry[]; boss: TrendEntry }[] = [];
  for (let d = 0; d < numDays; d++) {
    dayBuckets.push({ std: [], boss: bosses[d] });
  }

  const decades: DecadeLabel[] = ['2000s', '2010s', '2020s'];
  // Pass 1: give each day one from each decade not covered by its boss
  for (let d = 0; d < numDays; d++) {
    const bossDec = getDecadeFromDate(dayBuckets[d].boss.date);
    for (const dec of decades) {
      if (dec === bossDec) continue;
      if (stdByDecade[dec].length > 0) {
        dayBuckets[d].std.push(stdByDecade[dec].pop()!);
      }
    }
  }
  // Pass 2: fill remaining standard slots round-robin from remaining pool
  const leftoverStd = seededShuffle(
    [...stdByDecade['2000s'], ...stdByDecade['2010s'], ...stdByDecade['2020s']],
    `leftover-s${seasonIndex}`
  );
  for (let d = 0; d < numDays; d++) {
    while (dayBuckets[d].std.length < 4 && leftoverStd.length > 0) {
      dayBuckets[d].std.push(leftoverStd.pop()!);
    }
  }

  // Repair phase: deterministic steepest-descent swap loop across days until every day has 0 penalty
  const targetDecades = Math.min(3, countDecades(seasonEntries).size);
  const penalties = dayBuckets.map((b) => dayPenalty(b.std, b.boss, targetDecades));
  let consecutivePlateaus = 0;

  for (let pass = 0; pass < 400; pass++) {
    let badIdx = -1;
    let worstPen = 0;
    for (let d = 0; d < numDays; d++) {
      if (penalties[d] > worstPen) {
        worstPen = penalties[d];
        badIdx = d;
      }
    }
    if (badIdx === -1) break;

    let bestPartner = -1;
    let bestSlotA = -1;
    let bestSlotB = -1;
    let bestDelta = 0;
    let bestNewPenA = penalties[badIdx];
    let bestNewPenB = 0;
    let bestPrefersValidPartner = false;

    const plateauCandidates: {
      partnerIdx: number;
      slotA: number;
      slotB: number;
      newPenA: number;
      newPenB: number;
    }[] = [];

    for (let partnerIdx = 0; partnerIdx < numDays; partnerIdx++) {
      if (partnerIdx === badIdx) continue;
      const oldSum = penalties[badIdx] + penalties[partnerIdx];
      const partnerWasZero = penalties[partnerIdx] === 0;

      for (let slotA = 0; slotA < 4; slotA++) {
        for (let slotB = 0; slotB < 4; slotB++) {
          const tmp = dayBuckets[badIdx].std[slotA];
          dayBuckets[badIdx].std[slotA] = dayBuckets[partnerIdx].std[slotB];
          dayBuckets[partnerIdx].std[slotB] = tmp;

          const newPenA = dayPenalty(dayBuckets[badIdx].std, dayBuckets[badIdx].boss, targetDecades);
          const newPenB = dayPenalty(
            dayBuckets[partnerIdx].std,
            dayBuckets[partnerIdx].boss,
            targetDecades
          );

          // Revert temporary swap
          dayBuckets[partnerIdx].std[slotB] = dayBuckets[badIdx].std[slotA];
          dayBuckets[badIdx].std[slotA] = tmp;

          const delta = newPenA + newPenB - oldSum;
          if (delta < 0) {
            const prefersValidPartner = partnerWasZero && newPenB === 0;
            if (
              delta < bestDelta ||
              (delta === bestDelta && prefersValidPartner && !bestPrefersValidPartner)
            ) {
              bestDelta = delta;
              bestPartner = partnerIdx;
              bestSlotA = slotA;
              bestSlotB = slotB;
              bestNewPenA = newPenA;
              bestNewPenB = newPenB;
              bestPrefersValidPartner = prefersValidPartner;
            }
          } else if (delta === 0) {
            plateauCandidates.push({ partnerIdx, slotA, slotB, newPenA, newPenB });
          }
        }
      }
    }

    if (bestPartner !== -1) {
      consecutivePlateaus = 0;
      const tmp = dayBuckets[badIdx].std[bestSlotA];
      dayBuckets[badIdx].std[bestSlotA] = dayBuckets[bestPartner].std[bestSlotB];
      dayBuckets[bestPartner].std[bestSlotB] = tmp;
      penalties[badIdx] = bestNewPenA;
      penalties[bestPartner] = bestNewPenB;
    } else if (plateauCandidates.length > 0 && consecutivePlateaus < 5) {
      consecutivePlateaus++;
      const pick =
        plateauCandidates[Math.floor(rand() * plateauCandidates.length)];
      const tmp = dayBuckets[badIdx].std[pick.slotA];
      dayBuckets[badIdx].std[pick.slotA] = dayBuckets[pick.partnerIdx].std[pick.slotB];
      dayBuckets[pick.partnerIdx].std[pick.slotB] = tmp;
      penalties[badIdx] = pick.newPenA;
      penalties[pick.partnerIdx] = pick.newPenB;
    } else {
      break;
    }
  }

  return dayBuckets.map((bucket) => {
    const ordered = orderFiveRounds(bucket.std, bucket.boss);
    if (ordered && isValidDayGroup(ordered)) return ordered;
    const fallbackStd = [...bucket.std].sort((a, b) => a.difficulty - b.difficulty);
    return [...fallbackStd, bucket.boss];
  });
}

export interface ScheduledDailyPuzzle {
  date: string;
  dayNumber: number; // >= 1 for live days; <= 0 for pre-launch archive vault days
  seasonNumber: number;
  isPreLaunchVault: boolean;
  rounds: TrendEntry[];
}

const scheduleCache = new WeakMap<TrendEntry[], TrendEntry[][]>();

export function getFullDailySchedule(trends: TrendEntry[]): TrendEntry[][] {
  const cached = scheduleCache.get(trends);
  if (cached) return cached;

  const totalSeasons = Math.ceil(trends.length / SEASON_SIZE);
  const allDays: TrendEntry[][] = [];
  for (let s = 0; s < totalSeasons; s++) {
    const block = trends.slice(s * SEASON_SIZE, (s + 1) * SEASON_SIZE);
    allDays.push(...buildSeasonSchedule(block, s));
  }
  scheduleCache.set(trends, allDays);
  return allDays;
}

export function getDailyPuzzleForDate(
  utcDateStr: string,
  trends: TrendEntry[]
): ScheduledDailyPuzzle {
  const allDays = getFullDailySchedule(trends);
  const totalDays = allDays.length;
  const daysSinceEpoch = daysBetweenUTC(EPOCH_DATE, utcDateStr);

  if (daysSinceEpoch >= 0) {
    const dayNumber = daysSinceEpoch + 1;
    const idx = daysSinceEpoch % totalDays;
    const seasonNumber = Math.floor(idx / 40) + 1;
    return {
      date: utcDateStr,
      dayNumber,
      seasonNumber,
      isPreLaunchVault: false,
      rounds: allDays[idx],
    };
  }

  // Pre-launch Archive vault dates map deterministically to the tail end of the schedule
  // so they never spoil upcoming live Days #1..#180.
  const offset = Math.abs(daysSinceEpoch); // 1..30
  const idx = ((totalDays - offset) % totalDays + totalDays) % totalDays;
  return {
    date: utcDateStr,
    dayNumber: -offset + 1,
    seasonNumber: Math.floor(idx / 40) + 1,
    isPreLaunchVault: true,
    rounds: allDays[idx],
  };
}

export function filterTrendsByDifficulty(
  trends: TrendEntry[],
  difficulty: DifficultyMode
): TrendEntry[] {
  if (difficulty === 'easy') {
    // Younger-base modern viral pool: 2012–2026 iconic memes, pop culture, sports/gaming,
    // plus only mega-iconic difficulty-1 news/tech milestones.
    return trends.filter((t) => {
      const y = entryYear(t);
      if (y < 2012 || t.difficulty > 2) return false;
      if (t.category === 'News & Tech' && t.difficulty > 1) return false;
      return true;
    });
  }
  if (difficulty === 'medium') {
    // Chronically Online balanced pool: 2010–2026 (difficulty <= 3) + only iconic 2000s classics (difficulty 1 non-news).
    return trends.filter((t) => {
      const y = entryYear(t);
      if (y >= 2010) return t.difficulty <= 3;
      return t.difficulty === 1 && t.category !== 'News & Tech';
    });
  }
  return trends;
}

const curatedScheduleCache = new WeakMap<
  TrendEntry[],
  Partial<Record<DifficultyMode, TrendEntry[][]>>
>();

function buildCuratedSchedule(
  trends: TrendEntry[],
  difficulty: 'easy' | 'medium'
): TrendEntry[][] {
  let byDiff = curatedScheduleCache.get(trends);
  if (!byDiff) {
    byDiff = {};
    curatedScheduleCache.set(trends, byDiff);
  }
  const cached = byDiff[difficulty];
  if (cached) return cached;

  const pool = seededShuffle(
    filterTrendsByDifficulty(trends, difficulty),
    `trendlock-curated-${difficulty}-v1`
  );

  // Partition into non-repeating 5-round gauntlets ordered easiest -> hardest
  // while avoiding back-to-back identical years or categories.
  const remaining = [...pool];
  const days: TrendEntry[][] = [];
  const totalDays = Math.floor(remaining.length / ROUNDS_PER_DAY);

  for (let d = 0; d < totalDays; d++) {
    const picked: TrendEntry[] = [];
    for (let slot = 0; slot < ROUNDS_PER_DAY; slot++) {
      let chosenIdx = 0;
      if (picked.length > 0) {
        const prev = picked[picked.length - 1];
        const cleanIdx = remaining.findIndex(
          (item) =>
            entryYear(item) !== entryYear(prev) && item.category !== prev.category
        );
        if (cleanIdx !== -1) chosenIdx = cleanIdx;
      }
      picked.push(remaining.splice(chosenIdx, 1)[0]);
    }

    // Sort easiest -> hardest so Round 5 is the toughest Boss Round of the 5
    const sorted = [...picked].sort((a, b) => a.difficulty - b.difficulty);
    const boss = sorted[4];
    const fourStd = sorted.slice(0, 4);
    const ordered = orderFiveRounds(fourStd, boss) ?? [...fourStd, boss];
    days.push(ordered);
  }

  byDiff[difficulty] = days;
  return days;
}

export function getDailyPuzzleForDifficulty(
  utcDateStr: string,
  trends: TrendEntry[],
  difficulty: DifficultyMode = 'hard'
): ScheduledDailyPuzzle {
  if (difficulty === 'hard') {
    return getDailyPuzzleForDate(utcDateStr, trends);
  }
  const allDays = buildCuratedSchedule(trends, difficulty);
  const totalDays = allDays.length;
  const daysSinceEpoch = daysBetweenUTC(EPOCH_DATE, utcDateStr);

  if (daysSinceEpoch >= 0) {
    const dayNumber = daysSinceEpoch + 1;
    const idx = daysSinceEpoch % totalDays;
    return {
      date: utcDateStr,
      dayNumber,
      seasonNumber: Math.floor(idx / 40) + 1,
      isPreLaunchVault: false,
      rounds: allDays[idx],
    };
  }

  const offset = Math.abs(daysSinceEpoch);
  const idx = (((totalDays - offset) % totalDays) + totalDays) % totalDays;
  return {
    date: utcDateStr,
    dayNumber: -offset + 1,
    seasonNumber: Math.floor(idx / 40) + 1,
    isPreLaunchVault: true,
    rounds: allDays[idx],
  };
}

export function getTomorrowTeaser(
  todayUTC: string,
  trends: TrendEntry[],
  difficulty: DifficultyMode = 'hard'
): {
  category: TrendEntry['category'];
  decade: DecadeLabel;
  unlockDate: string;
  dayNumber: number;
} {
  const dt = new Date(
    Date.UTC(
      Number(todayUTC.slice(0, 4)),
      Number(todayUTC.slice(5, 7)) - 1,
      Number(todayUTC.slice(8, 10)) + 1
    )
  );
  const unlockDate = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    '0'
  )}-${String(dt.getUTCDate()).padStart(2, '0')}`;

  const tomorrowPuzzle = getDailyPuzzleForDifficulty(unlockDate, trends, difficulty);
  const bossRound = tomorrowPuzzle.rounds[ROUNDS_PER_DAY - 1];

  return {
    category: bossRound.category,
    decade: getDecadeFromDate(bossRound.date),
    unlockDate,
    dayNumber: tomorrowPuzzle.dayNumber,
  };
}

export function getPackEntries(
  packId: PackId,
  trends: TrendEntry[],
  difficulty: DifficultyMode = 'hard'
): TrendEntry[] {
  const def = THEMED_PACKS.find((p) => p.id === packId);
  const base =
    def?.filterType === 'decade' && def.filterValue === '2000s'
      ? trends
      : filterTrendsByDifficulty(trends, difficulty);
  if (!def) return base;
  const filtered =
    def.filterType === 'category'
      ? base.filter((t) => t.category === def.filterValue)
      : base.filter((t) => getDecadeFromDate(t.date) === def.filterValue);
  return filtered.length >= ROUNDS_PER_DAY
    ? filtered
    : def.filterType === 'category'
    ? trends.filter((t) => t.category === def.filterValue)
    : trends.filter((t) => getDecadeFromDate(t.date) === def.filterValue);
}

export function getPackGauntlet(
  packId: PackId,
  trends: TrendEntry[],
  seenIds: string[],
  playSeed: string,
  difficulty: DifficultyMode = 'hard'
): { rounds: TrendEntry[]; updatedSeenIds: string[] } {
  const pool = getPackEntries(packId, trends, difficulty);
  const seenSet = new Set(seenIds);
  let unseen = pool.filter((t) => !seenSet.has(t.id));

  let resetSeen = false;
  if (unseen.length < ROUNDS_PER_DAY) {
    unseen = pool;
    resetSeen = true;
  }

  let stdPool = seededShuffle(
    unseen.filter((t) => t.difficulty <= 3),
    `pack-std-${packId}-${difficulty}-${playSeed}`
  );
  let bossPool = seededShuffle(
    unseen.filter((t) => t.difficulty >= 4),
    `pack-boss-${packId}-${difficulty}-${playSeed}`
  );

  if (stdPool.length < 4 || (difficulty === 'hard' && bossPool.length < 1)) {
    const shuffled = seededShuffle(pool, `pack-fallback-${packId}-${difficulty}-${playSeed}`);
    stdPool = shuffled.filter((t) => t.difficulty <= 3);
    bossPool = shuffled.filter((t) => t.difficulty >= 4);
    resetSeen = true;
  }

  let chosenBoss = bossPool[0];
  let fourStd: TrendEntry[];
  if (chosenBoss) {
    fourStd = stdPool.filter((t) => t.id !== chosenBoss.id).slice(0, 4);
  } else {
    const picked = stdPool.slice(0, 5).sort((a, b) => a.difficulty - b.difficulty);
    chosenBoss = picked[picked.length - 1];
    fourStd = picked.slice(0, 4);
  }

  const ordered =
    orderFiveRounds(fourStd, chosenBoss) ??
    [...fourStd.sort((a, b) => a.difficulty - b.difficulty), chosenBoss];

  const baseSeen = resetSeen ? [] : seenIds;
  const updatedSeenIds = [...new Set([...baseSeen, ...ordered.map((r) => r.id)])];
  return { rounds: ordered, updatedSeenIds };
}

export function getNextUnlimitedTrend(
  eraFilter: EraFilter,
  trends: TrendEntry[],
  seenIds: string[],
  salt: string,
  difficulty: DifficultyMode = 'hard'
): { trend: TrendEntry; updatedSeenIds: string[] } {
  const diffPool = filterTrendsByDifficulty(trends, difficulty);
  const eraFiltered =
    eraFilter === 'all'
      ? diffPool
      : diffPool.filter((t) => getDecadeFromDate(t.date) === eraFilter);
  const pool =
    eraFiltered.length > 0
      ? eraFiltered
      : eraFilter === 'all'
      ? trends
      : trends.filter((t) => getDecadeFromDate(t.date) === eraFilter);

  const seenSet = new Set(seenIds);
  let unseen = pool.filter((t) => !seenSet.has(t.id));
  let baseSeen = seenIds;
  if (unseen.length === 0) {
    unseen = pool;
    const poolIds = new Set(pool.map((p) => p.id));
    baseSeen = seenIds.filter((id) => !poolIds.has(id));
  }

  const shuffled = seededShuffle(unseen, `unlimited-${difficulty}-${eraFilter}-${salt}`);
  const picked = shuffled[0];
  return {
    trend: picked,
    updatedSeenIds: [...baseSeen, picked.id],
  };
}
