#!/usr/bin/env node
/**
 * Pulls real non-death daily Current Events from Wikipedia's Portal:Current_events
 * into data/expansions/events-YYYY.json.
 *
 * Modes:
 *   --balanced   Builds an evenly-spaced (~44/year, ~3-4/month), playability-scored
 *                non-death dataset across 2002-2026 so every year has ~80-85 total trends.
 *   --daily      Pulls recent days for daily automated updates.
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
  /\b(dies|died|death|deaths|dead|killed|kills|killing|assassinated|assassination|passed away|passes away|suicide|obituary|massacre|bombing|airstrike|airstrikes|shooting|murder|casualties|fatalities|crash kills|explosion kills|beheaded|executed|torture)\b/i;

const HIGH_RECOGNITION_REGEX =
  /\b(super bowl|world series|nba|nfl|mlb|nhl|fifa|world cup|olympic|olympics|wimbledon|us open|grand prix|formula one|oscars|academy awards|grammy|emmy|golden globe|billboard|netflix|disney|marvel|pixar|apple|iphone|ipad|spacex|nasa|james webb|openai|chatgpt|google|microsoft|tesla|nintendo|playstation|xbox|pokemon|pokémon|gta|tiktok|youtube|twitter|bitcoin|nobel|eclipse|mars|moon|hurricane|eurovision|taylor swift|beyoncé|beyonce|drake|kanye|messi|ronaldo|lebron|steph curry|serena williams)\b/i;

const MEDIUM_RECOGNITION_REGEX =
  /\b(united states|u\.s\.|supreme court|congress|white house|european union|united nations|uk|britain|china|japan|canada|france|germany|championship|finals|gold medal|film|movie|album|festival|launch|launches|spacecraft|rocket|record|historic)\b/i;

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
  let s = (sentence.split(/(?<=[.!?])\s+/)[0] ?? sentence)
    .replace(/[.!?]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (s.length > 120) {
    // Prefer a natural clause break between 45 and 115 chars
    const clauseMatch = s.slice(0, 118).match(/^(.{45,115}?)(?:;\s|:\s|\s—\s|,\s+(?:which|where|while|after|before|as|including|with|and|or)\s+)/i);
    if (clauseMatch) {
      s = clauseMatch[1].trim();
    } else {
      const commaIdx = s.lastIndexOf(',', 115);
      if (commaIdx >= 45) {
        s = s.slice(0, commaIdx).trim();
      } else {
        s = s.slice(0, 128).replace(/\s+\S*$/, '').trim();
      }
    }
  }

  // Never end on a dangling preposition/article/conjunction
  const danglingRe = /\s+\b(a|an|the|in|on|at|to|for|of|with|by|from|and|or|as|into|near|over|after|before|between|during|against|under|says|amid|is|are|was|were|has|have|be)\b$/i;
  while (danglingRe.test(s) && s.length > 20) {
    s = s.replace(danglingRe, '').trim();
  }

  return s.replace(/^[-:,\s]+|[-:,\s]+$/g, '').trim();
}

function categorizeSection(sectionName, text) {
  const sec = sectionName.toLowerCase();
  const s = `${sec} ${text}`.toLowerCase();
  if (sec.includes('sport') || /\b(championship|world cup|olympic|nba|nfl|mlb|nhl|fifa|uefa|grand prix|f1|tennis|wimbledon|gold medal|super bowl|world series)\b/.test(s)) {
    return 'Sports & Gaming';
  }
  if (sec.includes('arts') || sec.includes('culture') || /\b(oscars|grammy|emmy|film|movie|album|song|netflix|disney|marvel|festival|eurovision)\b/.test(s)) {
    return 'Pop Culture & Movies';
  }
  if (/\b(tiktok|youtube|meme|viral|twitch|reddit|streamer|video game|nintendo|playstation|xbox|pokemon|pokémon)\b/.test(s)) {
    return 'Memes & Internet';
  }
  return 'News & Tech';
}

function scorePlayability(sectionName, text) {
  let score = 0;
  const sec = sectionName.toLowerCase();
  if (/sport|arts|culture|science|tech/i.test(sec)) score += 3;
  if (HIGH_RECOGNITION_REGEX.test(text)) score += 5;
  if (MEDIUM_RECOGNITION_REGEX.test(text)) score += 2;
  return score;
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
    if (cleaned.length < 36 || !/\s/.test(cleaned)) continue;
    if (DEATH_OR_DARK_REGEX.test(cleaned)) continue;
    items.push({ section, text: cleaned, score: scorePlayability(section, cleaned) });
  }
  return items.sort((a, b) => b.score - a.score);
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

function buildBalancedDates(fromYear, toYear, maxDate) {
  const sampleDays = [3, 8, 13, 18, 23, 27];
  const out = [];
  for (let y = fromYear; y <= toYear; y++) {
    for (let m = 1; m <= 12; m++) {
      for (const d of sampleDays) {
        const ds = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (ds <= maxDate) out.push(ds);
      }
    }
  }
  return out;
}

function rebalanceExistingEvents(entries, targetPerYear = 44) {
  const byMonth = new Map();
  for (const e of entries) {
    const ym = e.date.slice(0, 7);
    if (!byMonth.has(ym)) byMonth.set(ym, []);
    byMonth.get(ym).push(e);
  }
  // Score each existing entry so we keep the most recognizable/fun ones evenly across months
  const scoredPick = (e) => {
    let s = scorePlayability(e.category, `${e.title} ${e.blurb}`);
    if (e.category === 'Sports & Gaming' || e.category === 'Pop Culture & Movies') s += 2;
    return s;
  };
  const selected = [];
  for (const [, list] of [...byMonth.entries()].sort()) {
    list.sort((a, b) => scoredPick(b) - scoredPick(a) || a.date.localeCompare(b.date));
    // Pick up to 4 per month, spaced out
    const chosen = list.slice(0, Math.ceil(targetPerYear / 12));
    selected.push(...chosen);
  }
  return selected
    .sort((a, b) => scoredPick(b) - scoredPick(a))
    .slice(0, targetPerYear)
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function main() {
  const args = process.argv.slice(2);
  const isFixTitles = args.includes('--fix-titles');
  const isBalanced = args.includes('--balanced');
  const todayUTC = new Date().toISOString().slice(0, 10);
  const yesterdayUTC = addDays(todayUTC, -1);

  const { baseEntries, expansionEntries } = await loadAndValidateDataset();

  if (isFixTitles) {
    const files = (await fs.readdir(EXPANSIONS_DIR))
      .filter((f) => f.startsWith('events-') && f.endsWith('.json'))
      .sort();
    const seen = new Set(
      [...baseEntries, ...expansionEntries.filter((e) => !e.id.startsWith('evt-'))].map((e) =>
        e.title.trim().toLowerCase()
      )
    );
    let fixedCount = 0;
    for (const file of files) {
      const fullPath = path.join(EXPANSIONS_DIR, file);
      const entries = JSON.parse(await fs.readFile(fullPath, 'utf8'));
      const updated = entries.map((e) => {
        const candidate = makeHeadline(e.blurb || e.title);
        if (
          candidate.length >= 14 &&
          !YEAR_REGEX.test(candidate) &&
          !FULL_MONTH_REGEX.test(candidate) &&
          (!seen.has(candidate.toLowerCase()) || candidate.toLowerCase() === e.title.toLowerCase())
        ) {
          seen.add(candidate.toLowerCase());
          if (candidate !== e.title) fixedCount++;
          return { ...e, title: candidate };
        }
        seen.add(e.title.toLowerCase());
        return e;
      });
      await fs.writeFile(fullPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
    }
    console.log(`Fixed ${fixedCount} truncated event title(s) across ${files.length} files.`);
    return;
  }

  const seenIds = new Set(baseEntries.map((e) => e.id));
  const seenTitles = new Set(baseEntries.map((e) => e.title.trim().toLowerCase()));

  // Keep existing auto-* entries (capped major deaths/spikes)
  const autoEntries = expansionEntries.filter((e) => e.id.startsWith('auto-'));
  for (const e of autoEntries) {
    seenIds.add(e.id);
    seenTitles.add(e.title.trim().toLowerCase());
  }

  if (isBalanced) {
    const TARGET_PER_YEAR = 44; // + ~40 base = ~84 per year across 2002-2026!
    const currentYear = Number(yesterdayUTC.slice(0, 4));

    // Step 1: Rebalance any existing events-YYYY.json (e.g. 2023-2026) down to ~44/yr best entries
    const existingEvtByYear = new Map();
    for (const e of expansionEntries.filter((x) => x.id.startsWith('evt-'))) {
      const y = Number(e.date.slice(0, 4));
      if (!existingEvtByYear.has(y)) existingEvtByYear.set(y, []);
      existingEvtByYear.get(y).push(e);
    }

    const datesToFetch = [];
    const autoCountByYear = new Map();
    for (const e of autoEntries) {
      const y = Number(e.date.slice(0, 4));
      autoCountByYear.set(y, (autoCountByYear.get(y) ?? 0) + 1);
    }

    for (let y = 2002; y <= currentYear; y++) {
      const targetEvt = Math.max(24, TARGET_PER_YEAR - (autoCountByYear.get(y) ?? 0));
      const existingList = existingEvtByYear.get(y) ?? [];
      if (existingList.length >= targetEvt) {
        const balanced = rebalanceExistingEvents(existingList, targetEvt);
        existingEvtByYear.set(y, balanced);
        for (const e of balanced) {
          seenIds.add(e.id);
          seenTitles.add(e.title.trim().toLowerCase());
        }
      } else {
        datesToFetch.push(...buildBalancedDates(y, y, yesterdayUTC));
      }
    }

    console.log(`Balanced mode: fetching ${datesToFetch.length} evenly-spaced sample dates across 2002–${currentYear}...`);
    const batches = chunk(datesToFetch, 40);
    const fetchedByYear = new Map();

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
          for (const item of items) {
            if (item.score < 2) continue; // skip obscure low-recognition items
            const headline = makeHeadline(item.text);
            if (headline.length < 14 || headline.length > 140) continue;
            if (YEAR_REGEX.test(headline) || FULL_MONTH_REGEX.test(headline)) continue;
            if (seenTitles.has(headline.toLowerCase())) continue;

            const id = toIdSlug(headline, dateStr);
            if (seenIds.has(id)) continue;

            const blurb = stripSpoilers(item.text).slice(0, 220);
            if (blurb.length < 25 || YEAR_REGEX.test(blurb) || FULL_MONTH_REGEX.test(blurb)) continue;

            const category = categorizeSection(item.section, item.text);
            const difficulty = item.score >= 5 ? 2 : 3;

            seenIds.add(id);
            seenTitles.add(headline.toLowerCase());
            const y = Number(dateStr.slice(0, 4));
            if (!fetchedByYear.has(y)) fetchedByYear.set(y, []);
            fetchedByYear.get(y).push({
              id,
              title: headline,
              date: dateStr,
              category,
              difficulty,
              coTrending: ['Placeholder A', 'Placeholder B'],
              blurb,
            });
            break;
          }
        }
      }
      if (i < batches.length - 1) await sleep(120);
    }

    await fs.mkdir(EXPANSIONS_DIR, { recursive: true });
    const allNewToClue = [];
    for (let y = 2002; y <= currentYear; y++) {
      const targetEvt = Math.max(24, TARGET_PER_YEAR - (autoCountByYear.get(y) ?? 0));
      if (fetchedByYear.has(y)) {
        const balanced = rebalanceExistingEvents(fetchedByYear.get(y), targetEvt);
        allNewToClue.push(...balanced);
        existingEvtByYear.set(y, balanced);
      }
    }

    const withClues = assignUnrelatedClues(allNewToClue, [...baseEntries, ...autoEntries]);
    const cluedById = new Map(withClues.map((e) => [e.id, e]));

    for (let y = 2002; y <= currentYear; y++) {
      const list = (existingEvtByYear.get(y) ?? []).map((e) => cluedById.get(e.id) ?? e);
      const filePath = path.join(EXPANSIONS_DIR, `events-${y}.json`);
      await fs.writeFile(filePath, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
    }

    console.log(`Balanced dataset written across 2002–${currentYear}!`);
    return;
  }

  // Daily mode (--daily): pull recent 7 days
  const fromDate = addDays(yesterdayUTC, -6);
  const existingEventDates = new Set(
    expansionEntries.filter((e) => e.id.startsWith('evt-')).map((e) => e.date)
  );
  const dates = dateRange(fromDate, yesterdayUTC).filter((d) => !existingEventDates.has(d));
  console.log(`Daily mode: fetching Portal:Current_events for ${dates.length} day(s)...`);
  if (dates.length === 0) return;

  const portalTitles = dates.map(dateToPortalTitle);
  const titleToDate = new Map();
  dates.forEach((d, idx) => titleToDate.set(portalTitles[idx].replace(/_/g, ' '), d));
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&format=json&prop=revisions` +
    `&rvprop=content&rvslots=main&titles=${portalTitles.map((t) => encodeURIComponent(t)).join('|')}`;
  const data = await fetchJson(url);
  const rawNewEntries = [];
  if (data?.query?.pages) {
    for (const page of Object.values(data.query.pages)) {
      const dateStr = titleToDate.get(page?.title);
      const content = page?.revisions?.[0]?.slots?.main?.['*'];
      if (!dateStr || !content) continue;
      const items = parsePortalDay(content);
      for (const item of items) {
        if (item.score < 2) continue;
        const headline = makeHeadline(item.text);
        if (headline.length < 14 || headline.length > 78) continue;
        if (YEAR_REGEX.test(headline) || FULL_MONTH_REGEX.test(headline)) continue;
        if (seenTitles.has(headline.toLowerCase())) continue;
        const id = toIdSlug(headline, dateStr);
        if (seenIds.has(id)) continue;
        const blurb = stripSpoilers(item.text).slice(0, 220);
        if (blurb.length < 25 || YEAR_REGEX.test(blurb) || FULL_MONTH_REGEX.test(blurb)) continue;
        const category = categorizeSection(item.section, item.text);
        const difficulty = item.score >= 5 ? 2 : 3;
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
        break;
      }
    }
  }
  if (rawNewEntries.length === 0) return;
  const withClues = assignUnrelatedClues(rawNewEntries, [...baseEntries, ...expansionEntries]);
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
      // new
    }
    const merged = [...current, ...entries].sort((a, b) => a.date.localeCompare(b.date));
    await fs.writeFile(filePath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  }
  console.log(`Added ${withClues.length} daily Current Event(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
