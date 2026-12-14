#!/usr/bin/env node
/**
 * Pulls daily viral/trending Wikipedia Pageview spikes into data/expansions/auto-YYYY.json.
 *
 * Usage:
 *   node scripts/pullDailyTrends.mjs --backfill --from=2015-07-01 --to=2026-12-13
 *   node scripts/pullDailyTrends.mjs --daily   (default: pulls yesterday UTC + recent missing days)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { loadAndValidateDataset } from './validateDataset.mjs';

const ROOT = process.cwd();
const EXPANSIONS_DIR = path.join(ROOT, 'data', 'expansions');
const USER_AGENT = 'TrendLockBot/1.0 (https://github.com/declandrewry-star/Trendlock)';

const YEAR_REGEX = /\b20[0-2][0-9]\b|\b19[0-9]{2}\b/g;
const FULL_MONTH_REGEX =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi;

const BLOCKED_PREFIXES = [
  'Main_Page',
  'Special:',
  'Wikipedia:',
  'Portal:',
  'File:',
  'Help:',
  'Category:',
  'Template:',
  'Talk:',
  'User:',
  'Draft:',
  'Module:',
  'Deaths_in_',
  'List_of_',
  'Lists_of_',
  'Timeline_of_',
  '20',
  '19',
];

const BLOCKED_TERMS = [
  'xxx',
  'porn',
  'xnxx',
  'xvideos',
  'xhamster',
  'onlyfans',
  'hentai',
  'sex_',
  'sexual',
  'nude',
  'playboy',
  'penthouse',
  'chaturbate',
  'brazzers',
  'suicide',
  'disambiguation',
  'united_states',
  'world_war',
  'facebook',
  'youtube',
  'google',
  'instagram',
  'amazon',
  'twitter',
  'tiktok',
  'netflix',
  'wikipedia',
  'reddit',
  'donald_trump',
  'joe_biden',
  'barack_obama',
  'elon_musk',
  'taylor_swift',
  'cristiano_ronaldo',
  'lionel_messi',
  'cleopatra',
  'bible',
  'jesus',
  'india',
  'china',
  'russia',
  'ukraine',
  'new_york_city',
  'london',
  'los_angeles',
];

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'against', 'amid', 'among', 'april', 'august', 'back', 'becomes',
  'before', 'begins', 'behind', 'being', 'best', 'biggest', 'breaks', 'calls', 'comes', 'could',
  'daily', 'days', 'debut', 'debuts', 'december', 'down', 'drops', 'during', 'early', 'ends',
  'enters', 'ever', 'every', 'explodes', 'fans', 'february', 'film', 'final', 'first', 'from',
  'full', 'game', 'global', 'goes', 'great', 'high', 'historic', 'hits', 'home', 'huge', 'into',
  'internet', 'january', 'july', 'june', 'just', 'last', 'launch', 'launches', 'leaves', 'life',
  'like', 'live', 'makes', 'march', 'massive', 'meme', 'memes', 'million', 'more', 'most',
  'movie', 'music', 'named', 'national', 'news', 'next', 'night', 'november', 'october', 'online',
  'open', 'opens', 'over', 'part', 'people', 'play', 'players', 'pop', 'post', 'premieres',
  'record', 'records', 'release', 'releases', 'returns', 'reveals', 'says', 'season', 'second',
  'september', 'series', 'sets', 'shatters', 'shocks', 'show', 'shows', 'single', 'social',
  'song', 'sparks', 'star', 'stars', 'starts', 'still', 'story', 'strikes', 'stuns', 'summer',
  'super', 'sweeps', 'takes', 'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'three', 'time', 'times', 'today', 'tops', 'tour', 'turns', 'under', 'unveils', 'video',
  'viral', 'watch', 'wave', 'week', 'what', 'when', 'where', 'which', 'while', 'wild', 'wins',
  'winter', 'with', 'world', 'worldwide', 'year', 'years',
]);

function extractKeywords(text) {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
  );
}

function hasOverlap(a, b) {
  for (const w of a) if (b.has(w)) return true;
  return false;
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function dateRange(fromStr, toStr) {
  const dates = [];
  let cur = fromStr;
  while (cur <= toStr) {
    dates.push(cur);
    cur = addDays(cur, 1);
  }
  return dates;
}

function isCleanArticle(article) {
  if (!article || article.length < 3 || article.length > 90) return false;
  if (BLOCKED_PREFIXES.some((p) => article.startsWith(p))) return false;
  const lower = article.toLowerCase();
  if (BLOCKED_TERMS.some((term) => lower.includes(term))) return false;
  if (/^\d+$/.test(article)) return false;
  if (FULL_MONTH_REGEX.test(article.replace(/_/g, ' '))) return false;
  if (/^[a-z0-9._-]+$/i.test(article) && !article.includes('_') && article.startsWith('.')) {
    return false;
  }
  return true;
}

function cleanDisplayTitle(article) {
  let title = decodeURIComponent(article).replace(/_/g, ' ');
  // Remove disambiguation or year parentheticals like "(2024 film)" or "(TV series)"
  title = title.replace(/\s*\([^)]*\b20[0-2][0-9]\b[^)]*\)\s*/g, ' ');
  title = title.replace(/\s*\((film|TV series|video game|album|song|miniseries|season \d+)\)\s*/gi, ' ');
  title = title.replace(YEAR_REGEX, '').replace(/\s{2,}/g, ' ').trim();
  // Remove leading/trailing punctuation artifacts
  title = title.replace(/^[-:,\s]+|[-:,\s]+$/g, '').trim();
  return title;
}

function toIdSlug(title, dateStr) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `auto-${dateStr}-${base || 'trend'}`;
}

function categorizeTopic(rawArticle, cleanTitle) {
  const s = `${rawArticle} ${cleanTitle}`.toLowerCase();
  if (
    /(meme|viral|tiktok|youtube|twitch|reddit|streamer|youtuber|influencer|discord|4chan|roblox|minecraft|fortnite|vtuber|mrbeast|pewdiepie|ishowspeed|kai cenat)/i.test(
      s
    )
  ) {
    return 'Memes & Internet';
  }
  if (
    /(nba|nfl|mlb|nhl|ufc|wwe|fifa|world cup|olympic|super bowl|championship|grand prix|formula one|f1|tennis|wimbledon|boxing|fighter|basketball|football|soccer|baseball|esports|playstation|xbox|nintendo|video game|zelda|pokemon|pokémon|gta|elden ring|valorant|league of legends)/i.test(
      s
    )
  ) {
    return 'Sports & Gaming';
  }
  if (
    /(film|movie|series|album|song|singer|rapper|actor|actress|oscars|grammy|emmy|netflix|disney|marvel|star wars|anime|manga|band|tour|season|soundtrack|comedy|horror|musical)/i.test(
      s
    )
  ) {
    return 'Pop Culture & Movies';
  }
  return 'News & Tech';
}

function difficultyFromViews(views) {
  if (views >= 550000) return 1;
  if (views >= 300000) return 2;
  if (views >= 170000) return 3;
  if (views >= 95000) return 4;
  return 5;
}

function sanitizeClueLabel(title) {
  let s = title
    .replace(/\b20[0-2][0-9]\b/g, '')
    .replace(FULL_MONTH_REGEX, (m) => (m.toLowerCase() === 'march' ? 'Rally' : ''))
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (s.length > 64) {
    s = s.slice(0, 64).replace(/\s+\S*$/, '').trim();
  }
  return s;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWikimediaDay(dateStr, stats) {
  const [y, m, d] = dateStr.split('-');
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${y}/${m}/${d}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 429 || res.status >= 500) {
        stats.retries++;
        const retryAfterSec = Number(res.headers.get('retry-after'));
        const waitMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000 + 250, 20000)
            : 1200 * (attempt + 1);
        await sleep(waitMs);
        continue;
      }
      if (!res.ok) {
        stats.failed++;
        return [];
      }
      const data = await res.json();
      stats.ok++;
      const articles = data?.items?.[0]?.articles ?? [];
      return articles.slice(0, 60).filter((a) => isCleanArticle(a.article) && a.views >= 60000);
    } catch {
      stats.retries++;
      await sleep(800 * (attempt + 1));
    }
  }
  stats.failed++;
  return [];
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}

function assignUnrelatedClues(newEntries, allExistingEntries) {
  const byYear = new Map();
  for (const e of [...allExistingEntries, ...newEntries]) {
    const y = e.date.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(e);
  }

  const kwCache = new Map();
  const getKw = (e) => {
    let k = kwCache.get(e.id);
    if (!k) {
      k = extractKeywords(`${e.title} ${e.blurb}`);
      kwCache.set(e.id, k);
    }
    return k;
  };
  const dayNum = (ds) => Date.parse(`${ds}T00:00:00Z`) / 86400000;

  return newEntries.map((entry) => {
    const year = entry.date.slice(0, 4);
    const pool = byYear.get(year) ?? allExistingEntries;
    const myKw = getKw(entry);
    const myDay = dayNum(entry.date);

    const candidates = pool
      .filter((other) => {
        if (other.id === entry.id) return false;
        if (hasOverlap(myKw, getKw(other))) return false;
        const label = sanitizeClueLabel(other.title);
        if (label.length < 6) return false;
        if (/\b20[0-2][0-9]\b/.test(label) || FULL_MONTH_REGEX.test(label)) return false;
        return true;
      })
      .map((other) => {
        const gap = Math.abs(dayNum(other.date) - myDay);
        const sameCat = other.category === entry.category ? 30 : 0;
        return { other, gap, score: gap + sameCat, label: sanitizeClueLabel(other.title) };
      })
      .sort((a, b) => a.score - b.score || a.gap - b.gap);

    const first = candidates[0] ?? { label: 'Viral Meme Wave', other: { id: 'fb1', category: 'Memes & Internet' } };
    const second =
      candidates.find(
        (c) =>
          c.other.id !== first.other.id &&
          c.label.toLowerCase() !== first.label.toLowerCase() &&
          c.other.category !== first.other.category
      ) ??
      candidates.find(
        (c) =>
          c.other.id !== first.other.id &&
          c.label.toLowerCase() !== first.label.toLowerCase()
      ) ?? { label: 'Global Pop Culture Buzz' };

    return {
      ...entry,
      coTrending: [first.label, second.label],
    };
  });
}

async function main() {
  const args = process.argv.slice(2);
  const isBackfill = args.includes('--backfill');
  const todayUTC = new Date().toISOString().slice(0, 10);
  const yesterdayUTC = addDays(todayUTC, -1);

  const fromArg = args.find((a) => a.startsWith('--from='))?.split('=')[1];
  const toArg = args.find((a) => a.startsWith('--to='))?.split('=')[1];

  const fromDate = isBackfill ? fromArg || '2015-07-01' : addDays(yesterdayUTC, -6);
  const toDate = toArg && toArg <= yesterdayUTC ? toArg : yesterdayUTC;

  const { baseEntries, expansionEntries } = await loadAndValidateDataset();
  const existing = [...baseEntries, ...expansionEntries];
  const seenIds = new Set(existing.map((e) => e.id));
  const seenTitles = new Set(existing.map((e) => e.title.trim().toLowerCase()));
  const existingDates = new Set(expansionEntries.map((e) => e.date));

  const dates = dateRange(fromDate, toDate);
  console.log(`Fetching Wikimedia daily top articles for ${dates.length} day(s) (${fromDate} .. ${toDate})...`);

  const fetchStats = { ok: 0, retries: 0, failed: 0 };
  const dailyResults = await runPool(dates, 1, async (dateStr, idx) => {
    if (idx > 0) await sleep(120);
    if (isBackfill && idx > 0 && idx % 100 === 0) {
      console.log(`  ...fetched ${idx}/${dates.length} days (ok=${fetchStats.ok}, retries=${fetchStats.retries})`);
    }
    const articles = await fetchWikimediaDay(dateStr, fetchStats);
    return { dateStr, articles };
  });
  console.log(`Fetch complete: ok=${fetchStats.ok}, retries=${fetchStats.retries}, failed=${fetchStats.failed}`);

  // Track evergreen pages appearing across many days so we only pick genuine peak spikes
  const appearanceCount = new Map();
  const peakByArticle = new Map();

  for (const { dateStr, articles } of dailyResults) {
    for (const a of articles) {
      appearanceCount.set(a.article, (appearanceCount.get(a.article) ?? 0) + 1);
      const prevPeak = peakByArticle.get(a.article);
      if (!prevPeak || a.views > prevPeak.views) {
        peakByArticle.set(a.article, { dateStr, views: a.views });
      }
    }
  }

  const maxAllowedAppearances = isBackfill ? 45 : 999999;
  const maxPerDay = isBackfill ? 1 : 2;
  const rawNewEntries = [];

  for (const { dateStr, articles } of dailyResults) {
    if (!isBackfill && existingDates.has(dateStr)) continue;
    let addedToday = 0;

    // Prefer articles peaking on this exact date first, then highest views
    const ranked = [...articles].sort((a, b) => {
      const aIsPeak = peakByArticle.get(a.article)?.dateStr === dateStr ? 1 : 0;
      const bIsPeak = peakByArticle.get(b.article)?.dateStr === dateStr ? 1 : 0;
      if (aIsPeak !== bIsPeak) return bIsPeak - aIsPeak;
      return b.views - a.views;
    });

    for (const a of ranked) {
      if (addedToday >= maxPerDay) break;
      if ((appearanceCount.get(a.article) ?? 0) > maxAllowedAppearances) continue;
      if (isBackfill && peakByArticle.get(a.article)?.dateStr !== dateStr) continue;

      const title = cleanDisplayTitle(a.article);
      if (title.length < 4 || title.length > 76) continue;
      if (/\b20[0-2][0-9]\b|\b19[0-9]{2}\b/.test(title)) continue;
      if (FULL_MONTH_REGEX.test(title)) continue;

      const normTitle = title.toLowerCase();
      if (seenTitles.has(normTitle)) continue;

      const id = toIdSlug(title, dateStr);
      if (seenIds.has(id)) continue;

      const category = categorizeTopic(a.article, title);
      const difficulty = difficultyFromViews(a.views);
      const viewsFormatted = a.views.toLocaleString('en-US');

      seenIds.add(id);
      seenTitles.add(normTitle);
      addedToday++;

      rawNewEntries.push({
        id,
        title,
        date: dateStr,
        category,
        difficulty,
        coTrending: ['Placeholder A', 'Placeholder B'],
        blurb: `Spiked across global Wikipedia & search trends with ${viewsFormatted} daily views on its peak day.`,
      });
    }
  }

  if (rawNewEntries.length === 0) {
    console.log('No new entries needed — database is already up to date.');
    return;
  }

  const withClues = assignUnrelatedClues(rawNewEntries, existing);

  // Group into data/expansions/auto-YYYY.json
  await fs.mkdir(EXPANSIONS_DIR, { recursive: true });
  const byYear = new Map();
  for (const entry of withClues) {
    const y = entry.date.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(entry);
  }

  for (const [year, entries] of byYear.entries()) {
    const filePath = path.join(EXPANSIONS_DIR, `auto-${year}.json`);
    let current = [];
    try {
      current = JSON.parse(await fs.readFile(filePath, 'utf8'));
    } catch {
      // new file
    }
    const merged = [...current, ...entries].sort((a, b) => a.date.localeCompare(b.date));
    await fs.writeFile(filePath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  }

  console.log(`Added ${withClues.length} new daily trend entries across ${byYear.size} expansion year file(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
