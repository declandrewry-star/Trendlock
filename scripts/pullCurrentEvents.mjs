#!/usr/bin/env node
/**
 * Pulls real non-death daily Current Events from Wikipedia's Portal:Current_events
 * into data/expansions/events-YYYY.json so TrendLock has 2,000+ rich, non-death
 * news, sports, tech, and culture trends.
 *
 * Usage:
 *   node scripts/pullCurrentEvents.mjs --backfill --from=2023-01-01 --to=2026-12-14
 *   node scripts/pullCurrentEvents.mjs --daily
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { loadAndValidateDataset } from './validateDataset.mjs';

const ROOT = process.cwd();
const EXPANSIONS_DIR = path.join(ROOT, 'data', 'expansions');
const USER_AGENT = 'TrendLockBot/1.0 (https://github.com/declandrewry-star/Trendlock)';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const YEAR_REGEX = /\b(19[0-9]{2}|20[0-2][0-9])\b/g;
const FULL_MONTH_REGEX =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi;

const DEATH_OR_DARK_REGEX =
  /\b(dies|died|death|deaths|dead|killed|kills|killing|assassinated|assassination|passed away|passes away|suicide|obituary|massacre|bombing|airstrike|airstrikes|shooting|murder|casualties|fatalities|crash kills|explosion kills)\b/i;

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
  'records', 'release', 'releases', 'reveals', 'season', 'second', 'series', 'sets', 'shows',
  'since', 'social', 'some', 'song', 'spark', 'sparks', 'star', 'stars', 'state', 'still',
  'stream', 'streams', 'summer', 'take', 'takes', 'that', 'their', 'them', 'then', 'there',
  'these', 'they', 'this', 'those', 'three', 'through', 'time', 'times', 'today', 'top',
  'tour', 'trending', 'trends', 'turns', 'under', 'until', 'video', 'viral', 'watch', 'week',
  'were', 'what', 'when', 'where', 'which', 'while', 'will', 'wins', 'with', 'world', 'year',
  'years', 'young', 'united', 'states', 'government', 'president', 'minister', 'court',
]);

function extractKeywords(text) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return new Set(words);
}

function hasOverlap(setA, setB) {
  for (const w of setA) {
    if (setB.has(w)) return true;
  }
  return false;
}

function addDays(dateStr, delta) {
  const ms = Date.parse(`${dateStr}T00:00:00Z`) + delta * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

function dateRange(fromStr, toStr) {
  const out = [];
  let cur = fromStr;
  while (cur <= toStr) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function cleanWikitext(raw) {
  return raw
    .replace(/\[https?:\/\/[^\s\]]+\s*\([^)]*\)\s*\]/g, '')
    .replace(/\[https?:\/\/[^\s\]]+\s*([^\]]*)\]/g, '')
    .replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, '$2')
    .replace(/'''?/g, '')
    .replace(/\{\{[^}]+\}\}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\(\s*''[^)]*''\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function stripSpoilers(text) {
  return text
    .replace(YEAR_REGEX, '')
    .replace(FULL_MONTH_REGEX, (m) => (m.toLowerCase() === 'march' ? 'spring' : ''))
    .replace(/\b(on|in|since|until|from|during|before|after)\s*,?\s*(?=[.,;]|$)/gi, '')
    .replace(/\s+\d{1,2}\s*,/g, ',')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

function makeHeadline(sentence) {
  // Take first clause/sentence up to 74 chars
  let s = sentence.split(/(?<=[.!?])\s+/)[0] ?? sentence;
  s = s.replace(/[.!?]+$/, '').trim();
  if (s.length > 74) {
    // Try cutting at comma or semicolon if >= 28 chars
    const commaIdx = s.indexOf(',');
    if (commaIdx >= 28 && commaIdx <= 72) {
      s = s.slice(0, commaIdx).trim();
    } else {
      s = s.slice(0, 72).replace(/\s+\S*$/, '').trim();
    }
  }
  return s.replace(/^[-:,\s]+|[-:,\s]+$/g, '').trim();
}

function categorizeSection(sectionName, text) {
  const sec = sectionName.toLowerCase();
  const s = `${sec} ${text}`.toLowerCase();
  if (sec.includes('sport') || /\b(championship|world cup|olympic|nba|nfl|mlb|nhl|fifa|uefa|grand prix|f1|tennis|wimbledon|gold medal)\b/.test(s)) {
    return 'Sports & Gaming';
  }
  if (sec.includes('arts') || sec.includes('culture') || /\b(oscars|grammy|emmy|film|movie|album|song|netflix|festival|eurovision)\b/.test(s)) {
    return 'Pop Culture & Movies';
  }
  if (/\b(tiktok|youtube|meme|viral|twitch|reddit|streamer|video game|nintendo|playstation|xbox)\b/.test(s)) {
    return 'Memes & Internet';
  }
  return 'News & Tech';
}

function parsePortalDay(wikitext) {
  const lines = wikitext.split('\n');
  let section = 'General';
  const items = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const secMatch = trimmed.match(/^'''([^']+)'''$/);
    if (secMatch) {
      section = secMatch[1];
      continue;
    }
    if (!trimmed.startsWith('*')) continue;
    const cleaned = stripSpoilers(cleanWikitext(trimmed.replace(/^\*+\s*/, '')));
    // Skip topic-only headers like "Russo-Ukrainian war" with no verb/sentence
    if (cleaned.length < 36 || !/\s/.test(cleaned)) continue;
    if (DEATH_OR_DARK_REGEX.test(cleaned)) continue;
    items.push({ section, text: cleaned });
  }
  return items;
}

function dateToPortalTitle(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `Portal:Current_events/${y}_${MONTHS[m - 1]}_${d}`;
}

async function fetchJson(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      await sleep(800 * (attempt + 1));
    }
  }
  return null;
}

function toIdSlug(title, dateStr) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
  return `evt-${dateStr}-${base || 'event'}`;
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
        const label = other.title.slice(0, 64).trim();
        if (label.length < 8) return false;
        if (YEAR_REGEX.test(label) || FULL_MONTH_REGEX.test(label)) return false;
        return true;
      })
      .map((other) => {
        const gap = Math.abs(dayNum(other.date) - myDay);
        const sameCat = other.category === entry.category ? 30 : 0;
        return { other, gap, score: gap + sameCat, label: other.title.slice(0, 64).trim() };
      })
      .sort((a, b) => a.score - b.score || a.gap - b.gap);

    const first = candidates[0] ?? { label: 'Global Tech & Pop Culture Surge', other: { id: 'fb1', category: 'News & Tech' } };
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
      ) ?? { label: 'Major Championship & Viral Trend' };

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

  const fromDate = isBackfill ? fromArg || '2023-01-01' : addDays(yesterdayUTC, -6);
  const toDate = toArg && toArg <= yesterdayUTC ? toArg : yesterdayUTC;

  const { baseEntries, expansionEntries } = await loadAndValidateDataset();
  const existing = [...baseEntries, ...expansionEntries];
  const seenIds = new Set(existing.map((e) => e.id));
  const seenTitles = new Set(existing.map((e) => e.title.trim().toLowerCase()));
  const existingEventDates = new Set(
    expansionEntries.filter((e) => e.id.startsWith('evt-')).map((e) => e.date)
  );

  const dates = dateRange(fromDate, toDate).filter((d) => !existingEventDates.has(d));
  console.log(`Fetching Portal:Current_events for ${dates.length} day(s)...`);

  const batches = chunk(dates, 40);
  const rawNewEntries = [];

  for (let i = 0; i < batches.length; i++) {
    const portalTitles = batches[i].map(dateToPortalTitle);
    const titleToDate = new Map();
    batches[i].forEach((d, idx) => {
      titleToDate.set(portalTitles[idx].replace(/_/g, ' '), d);
    });
    const joined = portalTitles.map((t) => encodeURIComponent(t)).join('|');
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&format=json&prop=revisions` +
      `&rvprop=content&rvslots=main&titles=${joined}`;
    const data = await fetchJson(url);
    if (data?.query?.pages) {
      for (const page of Object.values(data.query.pages)) {
        const dateStr = titleToDate.get(page?.title);
        const content = page?.revisions?.[0]?.slots?.main?.['*'];
        if (!dateStr || !content) continue;

        const items = parsePortalDay(content);
        // Prefer Sports, Arts/Culture, Science/Tech first for variety, then Politics/Business
        items.sort((a, b) => {
          const scoreSec = (sec) =>
            /sport|arts|culture|science|tech/i.test(sec) ? 0 : 1;
          return scoreSec(a.section) - scoreSec(b.section);
        });

        for (const item of items) {
          const headline = makeHeadline(item.text);
          if (headline.length < 14 || headline.length > 78) continue;
          if (YEAR_REGEX.test(headline) || FULL_MONTH_REGEX.test(headline)) continue;
          if (seenTitles.has(headline.toLowerCase())) continue;

          const id = toIdSlug(headline, dateStr);
          if (seenIds.has(id)) continue;

          const blurb = stripSpoilers(item.text).slice(0, 220);
          if (blurb.length < 25 || YEAR_REGEX.test(blurb) || FULL_MONTH_REGEX.test(blurb)) continue;

          const category = categorizeSection(item.section, item.text);
          const difficulty =
            category === 'Sports & Gaming' || category === 'Pop Culture & Movies' ? 2 : 3;

          seenIds.add(id);
          seenTitles.add(headline.toLowerCase());
          rawNewEntries.push({
            id,
            title: headline,
            date: dateStr,
            category,
            difficulty,
            coTrending: ['Placeholder A', 'Placeholder B'],
            blurb,
          });
          break; // 1 clean non-death current event per day
        }
      }
    }
    if (i < batches.length - 1) await sleep(120);
  }

  if (rawNewEntries.length === 0) {
    console.log('No new current-event entries needed.');
    return;
  }

  const withClues = assignUnrelatedClues(rawNewEntries, existing);
  await fs.mkdir(EXPANSIONS_DIR, { recursive: true });
  const byYear = new Map();
  for (const entry of withClues) {
    const y = entry.date.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(entry);
  }

  for (const [year, entries] of byYear.entries()) {
    const filePath = path.join(EXPANSIONS_DIR, `events-${year}.json`);
    let current = [];
    try {
      current = JSON.parse(await fs.readFile(filePath, 'utf8'));
    } catch {
      // new file
    }
    const merged = [...current, ...entries].sort((a, b) => a.date.localeCompare(b.date));
    await fs.writeFile(filePath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  }

  console.log(`Added ${withClues.length} non-death Current Event entries across ${byYear.size} year file(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
