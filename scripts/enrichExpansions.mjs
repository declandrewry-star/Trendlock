#!/usr/bin/env node
/**
 * Enriches existing data/expansions/auto-*.json entries with real Wikipedia context:
 * - Detects deaths ("Name — Passes Away"), Portal:Current_events headlines, and roles/media types
 * - Replaces generic view-count blurbs with real spoiler-free Wikipedia summaries
 * - Removes disambiguation pages (e.g. "Topics referred to by the same term")
 *
 * Usage:
 *   node scripts/enrichExpansions.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const EXPANSIONS_DIR = path.join(ROOT, 'data', 'expansions');
const USER_AGENT = 'TrendLockBot/1.0 (https://github.com/declandrewry-star/Trendlock)';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const YEAR_REGEX = /\b20[0-2][0-9]\b/g;
const FULL_MONTH_REGEX =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi;

function stripSpoilers(text) {
  if (!text) return '';
  return text
    .replace(/\(\s*born\s+[^)]+\)/gi, '')
    .replace(/\(\s*\d{4}\s*[–-]\s*\d{4}\s*\)/g, '')
    .replace(/\(\s*\d{4}\s*[–-]\s*present\s*\)/gi, '')
    .replace(YEAR_REGEX, '')
    .replace(FULL_MONTH_REGEX, (m) => (m.toLowerCase() === 'march' ? 'spring' : ''))
    .replace(/\b(on|in|since|until|from|during|before|after)\s*,?\s*(?=[.,;]|$)/gi, '')
    .replace(/\s+\d{1,2}\s*,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim();
}

function cleanWikitext(raw) {
  if (!raw) return '';
  return raw
    .replace(/\[https?:\/\/[^\s\]]+\s*([^\]]*)\]/g, '') // external links
    .replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, '$2') // [[Target|Label]] -> Label
    .replace(/'''?/g, '')
    .replace(/\{\{[^}]+\}\}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\([^)]*\)/g, (m) => (m.length < 25 ? '' : m))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function fetchWikiMetadataBatch(titles) {
  const metaMap = new Map();
  const batches = chunk(titles, 40);
  for (let i = 0; i < batches.length; i++) {
    const joined = batches[i].map((t) => encodeURIComponent(t)).join('|');
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1` +
      `&prop=description|extracts|categories&exintro=1&explaintext=1&exsentences=2&cllimit=max&titles=${joined}`;
    const data = await fetchJson(url);
    if (data?.query) {
      const redirects = new Map();
      for (const r of data.query.redirects ?? []) {
        redirects.set(r.from, r.to);
      }
      const normalized = new Map();
      for (const n of data.query.normalized ?? []) {
        normalized.set(n.from, n.to);
      }
      const byTitle = new Map();
      for (const page of Object.values(data.query.pages ?? {})) {
        if (page && page.title && !page.missing) {
          byTitle.set(page.title, {
            title: page.title,
            description: page.description ?? '',
            extract: page.extract ?? '',
            categories: (page.categories ?? []).map((c) => c.title.replace(/^Category:/, '')),
          });
        }
      }
      for (const orig of batches[i]) {
        const step1 = normalized.get(orig) ?? orig;
        const step2 = redirects.get(step1) ?? step1;
        const info = byTitle.get(step2) ?? byTitle.get(step1) ?? byTitle.get(orig);
        if (info) metaMap.set(orig, info);
      }
    }
    if (i < batches.length - 1) await sleep(120);
  }
  return metaMap;
}

function dateToPortalTitle(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `Portal:Current_events/${y}_${MONTHS[m - 1]}_${d}`;
}

async function fetchCurrentEventsBatch(dates) {
  const eventsByDate = new Map();
  const uniqueDates = [...new Set(dates)];
  const batches = chunk(uniqueDates, 40);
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
        const content = page?.revisions?.[0]?.slots?.main?.['*'];
        const d = titleToDate.get(page?.title);
        if (d && content) {
          const bullets = content
            .split('\n')
            .filter((line) => line.trim().startsWith('*'))
            .map((line) => cleanWikitext(line.replace(/^\*+\s*/, '')))
            .filter((line) => line.length >= 20);
          eventsByDate.set(d, bullets);
        }
      }
    }
    if (i < batches.length - 1) await sleep(120);
  }
  return eventsByDate;
}

function isDisambiguation(meta) {
  if (!meta) return false;
  const desc = meta.description.toLowerCase();
  if (desc.includes('topics referred to by the same term') || desc.includes('disambiguation')) {
    return true;
  }
  if (meta.categories.some((c) => c.toLowerCase().includes('disambiguation'))) {
    return true;
  }
  if (/may refer to:|often refers to:/i.test(meta.extract)) {
    return true;
  }
  return false;
}

function shortenDescription(desc) {
  if (!desc) return '';
  let s = stripSpoilers(desc)
    .replace(/\b(from|since)\s+to\b/gi, '')
    .replace(/\(\s*\)/g, '')
    .trim();
  if (s.length > 42) {
    // Take first clause before "who", "from", "at", or comma
    s = s.split(/\s+(?:who|from|in|of the|since)\s+|,/i)[0].trim();
  }
  if (s.length > 36) return '';
  // Title-case words lightly
  return s
    .split(/\s+/)
    .map((w) => (w.length <= 2 ? w : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

function buildContextSuffix(baseName, entry, meta, dayBullets) {
  const year = entry.date.slice(0, 4);
  const desc = meta?.description ?? '';
  const extract = meta?.extract ?? '';
  const cats = meta?.categories ?? [];

  // 1. Check for death in that exact year
  const diedThisYear =
    cats.some((c) => c === `${year} deaths`) ||
    new RegExp(`[–-]\\s*${year}\\)`).test(desc) ||
    new RegExp(`died[^.]{0,40}\\b${year}\\b`, 'i').test(extract);

  if (diedThisYear) {
    const shortRole = shortenDescription(desc);
    const suffix = 'Passes Away';
    const blurbCore = stripSpoilers(extract || desc);
    return {
      title: `${baseName} — ${suffix}`,
      blurb: blurbCore || `${baseName} (${shortRole || 'public figure'}) passed away, sparking a massive search surge.`,
    };
  }

  // 2. Check Portal:Current_events bullets on that exact date
  if (dayBullets && dayBullets.length > 0) {
    const nameLower = baseName.toLowerCase();
    const lastWord = nameLower.split(/\s+/).pop() ?? '';
    const match =
      dayBullets.find((b) => b.toLowerCase().includes(nameLower)) ??
      (lastWord.length >= 5
        ? dayBullets.find((b) => new RegExp(`\\b${lastWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(b))
        : undefined);

    if (match) {
      const cleanBullet = stripSpoilers(match);
      // Try to extract a crisp short action tag from the bullet
      const lower = cleanBullet.toLowerCase();
      let tag = 'In the News';
      if (/\b(wins|won|defeats|defeated|captures|captured title|championship|gold medal)\b/.test(lower)) {
        tag = 'Major Victory';
      } else if (/\b(dies|died|killed|assassinated|passed away)\b/.test(lower)) {
        tag = 'Passes Away';
      } else if (/\b(arrested|captured|indicted|charged|convicted|sentenced)\b/.test(lower)) {
        tag = 'Arrest / Indictment';
      } else if (/\b(elected|sworn in|inaugurated|appointed|resigns|resigned|impeached)\b/.test(lower)) {
        tag = 'Political Milestone';
      } else if (/\b(retires|retired|retirement)\b/.test(lower)) {
        tag = 'Announces Retirement';
      } else if (/\b(released|premieres|premiered|launches|launched)\b/.test(lower)) {
        tag = 'Major Release';
      }
      const shortRole = shortenDescription(desc);
      const title =
        tag !== 'In the News'
          ? `${baseName} — ${tag}`
          : shortRole
            ? `${baseName} (${shortRole}) — News Spike`
            : `${baseName} — Headline Spike`;
      return {
        title,
        blurb: cleanBullet.slice(0, 220),
      };
    }
  }

  // 3. Otherwise use Wikipedia description + extract
  const shortRole = shortenDescription(desc);
  const isPerson =
    cats.some((c) => c === 'Living people' || /\bbirths$/.test(c)) ||
    /\b(actor|actress|singer|rapper|musician|politician|player|athlete|director|writer|youtuber|streamer|president|minister|coach)\b/i.test(
      desc
    );

  const blurbCore = stripSpoilers(extract);
  if (isPerson) {
    const title = shortRole
      ? `${baseName} (${shortRole}) — Viral Spike`
      : `${baseName} — Viral Search Spike`;
    return {
      title,
      blurb: blurbCore || entry.blurb,
    };
  }

  // Non-person (movie, show, game, event)
  const alreadyDescriptive =
    /\b(film|movie|series|game|awards|cup|olympics|festival|war|conflict|earthquake|election|album|song|championship|strike|protests)\b/i.test(
      baseName
    );
  const title =
    !alreadyDescriptive && shortRole
      ? `${baseName} (${shortRole})`
      : baseName;

  return {
    title,
    blurb: blurbCore || entry.blurb,
  };
}

async function main() {
  const files = (await fs.readdir(EXPANSIONS_DIR))
    .filter((f) => f.endsWith('.json'))
    .sort();

  const allByFile = new Map();
  const allEntries = [];
  for (const file of files) {
    const fullPath = path.join(EXPANSIONS_DIR, file);
    const data = JSON.parse(await fs.readFile(fullPath, 'utf8'));
    allByFile.set(file, data);
    allEntries.push(...data);
  }

  console.log(`Enriching ${allEntries.length} expansion entries across ${files.length} files...`);

  // Strip any previous enrichment suffix if re-run
  const baseNames = allEntries.map((e) => e.title.split(' — ')[0].replace(/\s*\([^)]+\)\s*$/, '').trim() || e.title);
  const uniqueBaseNames = [...new Set(baseNames)];
  const allDates = allEntries.map((e) => e.date);

  console.log(`Fetching Wikipedia metadata for ${uniqueBaseNames.length} unique topics...`);
  const metaMap = await fetchWikiMetadataBatch(uniqueBaseNames);

  console.log(`Fetching Portal:Current_events for ${new Set(allDates).size} dates...`);
  const eventsByDate = await fetchCurrentEventsBatch(allDates);

  let enrichedCount = 0;
  let removedDisambig = 0;
  const seenTitles = new Set();

  for (const file of files) {
    const entries = allByFile.get(file);
    const updated = [];

    for (const entry of entries) {
      const baseName = entry.title.split(' — ')[0].replace(/\s*\([^)]+\)\s*$/, '').trim() || entry.title;
      const meta = metaMap.get(baseName);
      if (isDisambiguation(meta)) {
        removedDisambig++;
        continue;
      }

      const dayBullets = eventsByDate.get(entry.date);
      const { title, blurb } = buildContextSuffix(baseName, entry, meta, dayBullets);

      // Ensure title is unique and spoiler-free
      let finalTitle = stripSpoilers(title);
      if (finalTitle.length < 4 || finalTitle.length > 90) {
        finalTitle = baseName;
      }
      if (seenTitles.has(finalTitle.toLowerCase())) {
        finalTitle = `${baseName} — Peak`;
        if (seenTitles.has(finalTitle.toLowerCase())) continue;
      }
      seenTitles.add(finalTitle.toLowerCase());

      let finalBlurb = stripSpoilers(blurb);
      if (finalBlurb.length < 25) {
        finalBlurb = `${finalTitle} — ${entry.blurb}`.slice(0, 220);
      }

      if (finalTitle !== entry.title || finalBlurb !== entry.blurb) {
        enrichedCount++;
      }

      updated.push({
        ...entry,
        title: finalTitle,
        blurb: finalBlurb,
      });
    }

    const fullPath = path.join(EXPANSIONS_DIR, file);
    await fs.writeFile(fullPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
  }

  console.log(`Done! Enriched ${enrichedCount} entries, removed ${removedDisambig} disambiguation pages.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
