#!/usr/bin/env node
/**
 * Validates all modular year files (data/years/2000.json .. 2026.json)
 * plus any optional expansion files (data/expansions/*.json).
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const YEARS_DIR = path.join(ROOT, 'data', 'years');
const EXPANSIONS_DIR = path.join(ROOT, 'data', 'expansions');

const VALID_CATEGORIES = new Set([
  'Memes & Internet',
  'Pop Culture & Movies',
  'Sports & Gaming',
  'News & Tech',
]);

const FULL_MONTH_REGEX =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/i;
const YEAR_SPOILER_REGEX = /\b20[0-2][0-9]\b/;
const MAX_DATE = new Date().toISOString().slice(0, 10);
const MAX_YEAR_LIMIT = Math.max(2026, new Date().getUTCFullYear());

function isValidCalendarDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 2000 || y > MAX_YEAR_LIMIT || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export async function loadAndValidateDataset() {
  const errors = [];
  const allEntries = [];
  const seenIds = new Set();
  const seenTitles = new Set();

  for (let year = 2000; year <= 2026; year++) {
    const filePath = path.join(YEARS_DIR, `${year}.json`);
    let raw;
    try {
      raw = await fs.readFile(filePath, 'utf8');
    } catch {
      errors.push(`Missing year file: data/years/${year}.json`);
      continue;
    }

    let entries;
    try {
      entries = JSON.parse(raw);
    } catch (err) {
      errors.push(`Invalid JSON in data/years/${year}.json: ${err.message}`);
      continue;
    }

    if (!Array.isArray(entries)) {
      errors.push(`data/years/${year}.json must export a JSON array`);
      continue;
    }

    if (entries.length < 38 || entries.length > 42) {
      errors.push(
        `data/years/${year}.json has ${entries.length} entries (expected 38–42)`
      );
    }

    let bossCount = 0;
    for (const [idx, item] of entries.entries()) {
      const loc = `data/years/${year}.json[${idx}] (${item?.id || 'no-id'})`;
      if (!item || typeof item !== 'object') {
        errors.push(`${loc}: entry must be an object`);
        continue;
      }
      if (!item.id || typeof item.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id)) {
        errors.push(`${loc}: invalid id "${item.id}"`);
      } else if (seenIds.has(item.id)) {
        errors.push(`${loc}: duplicate id "${item.id}"`);
      } else {
        seenIds.add(item.id);
      }

      if (!item.title || typeof item.title !== 'string' || item.title.trim().length < 4) {
        errors.push(`${loc}: missing or too short title`);
      } else {
        const normTitle = item.title.trim().toLowerCase();
        if (seenTitles.has(normTitle)) {
          errors.push(`${loc}: duplicate title "${item.title}"`);
        } else {
          seenTitles.add(normTitle);
        }
        if (YEAR_SPOILER_REGEX.test(item.title)) {
          errors.push(`${loc}: spoiler 4-digit year found in title "${item.title}"`);
        }
      }

      if (!item.date || typeof item.date !== 'string' || !isValidCalendarDate(item.date)) {
        errors.push(`${loc}: invalid calendar date "${item.date}"`);
      } else {
        if (!item.date.startsWith(`${year}-`)) {
          errors.push(`${loc}: date "${item.date}" does not match file year ${year}`);
        }
        if (item.date > MAX_DATE) {
          errors.push(`${loc}: date "${item.date}" exceeds max allowed date ${MAX_DATE}`);
        }
      }

      if (!VALID_CATEGORIES.has(item.category)) {
        errors.push(`${loc}: invalid category "${item.category}"`);
      }

      if (!Number.isInteger(item.difficulty) || item.difficulty < 1 || item.difficulty > 5) {
        errors.push(`${loc}: difficulty must be integer 1..5, got ${item.difficulty}`);
      } else if (item.difficulty >= 4) {
        bossCount++;
      }

      if (!Array.isArray(item.coTrending) || item.coTrending.length !== 2) {
        errors.push(`${loc}: coTrending must have exactly 2 items`);
      } else {
        for (const clue of item.coTrending) {
          if (!clue || typeof clue !== 'string' || clue.trim().length < 3) {
            errors.push(`${loc}: invalid coTrending clue "${clue}"`);
          } else {
            if (YEAR_SPOILER_REGEX.test(clue)) {
              errors.push(`${loc}: year spoiler in coTrending "${clue}"`);
            }
            if (FULL_MONTH_REGEX.test(clue)) {
              errors.push(`${loc}: month name spoiler in coTrending "${clue}"`);
            }
          }
        }
      }

      if (!item.blurb || typeof item.blurb !== 'string' || item.blurb.trim().length < 18) {
        errors.push(`${loc}: blurb is missing or too short`);
      }

      allEntries.push({
        id: item.id,
        title: item.title?.trim(),
        date: item.date,
        category: item.category,
        difficulty: item.difficulty,
        coTrending: item.coTrending?.map((c) => c.trim()),
        blurb: item.blurb?.trim(),
      });
    }

    const bossRatio = entries.length ? bossCount / entries.length : 0;
    if (bossRatio < 0.15 || bossRatio > 0.3) {
      errors.push(
        `data/years/${year}.json boss count ${bossCount}/${entries.length} (${(bossRatio * 100).toFixed(1)}%) outside 15%–30%`
      );
    }
  }

  // Optional expansions
  const expansionEntries = [];
  try {
    const files = (await fs.readdir(EXPANSIONS_DIR)).filter((f) => f.endsWith('.json')).sort();
    for (const file of files) {
      const items = JSON.parse(await fs.readFile(path.join(EXPANSIONS_DIR, file), 'utf8'));
      if (!Array.isArray(items)) {
        errors.push(`data/expansions/${file} must be a JSON array`);
        continue;
      }
      for (const [idx, item] of items.entries()) {
        const loc = `data/expansions/${file}[${idx}]`;
        if (!item?.id || seenIds.has(item.id)) errors.push(`${loc}: invalid or duplicate id`);
        else seenIds.add(item.id);
        if (!item?.title || seenTitles.has(item.title.trim().toLowerCase()))
          errors.push(`${loc}: invalid or duplicate title`);
        else seenTitles.add(item.title.trim().toLowerCase());
        if (YEAR_SPOILER_REGEX.test(item?.title || ''))
          errors.push(`${loc}: year spoiler in title`);
        if (!isValidCalendarDate(item?.date || '') || item.date > MAX_DATE)
          errors.push(`${loc}: invalid date`);
        if (!VALID_CATEGORIES.has(item?.category)) errors.push(`${loc}: invalid category`);
        if (!Number.isInteger(item?.difficulty) || item.difficulty < 1 || item.difficulty > 5)
          errors.push(`${loc}: invalid difficulty`);
        if (!Array.isArray(item?.coTrending) || item.coTrending.length !== 2)
          errors.push(`${loc}: coTrending must have length 2`);
        else {
          for (const c of item.coTrending) {
            if (YEAR_SPOILER_REGEX.test(c) || FULL_MONTH_REGEX.test(c))
              errors.push(`${loc}: spoiler in coTrending "${c}"`);
          }
        }
        if (!item?.blurb || item.blurb.trim().length < 18) errors.push(`${loc}: missing blurb`);
        expansionEntries.push({
          id: item.id,
          title: item.title?.trim(),
          date: item.date,
          category: item.category,
          difficulty: item.difficulty,
          coTrending: item.coTrending?.map((c) => c.trim()),
          blurb: item.blurb?.trim(),
        });
      }
    }
  } catch {
    // data/expansions optional
  }

  const totalCount = allEntries.length + expansionEntries.length;
  if (totalCount < 1000) {
    errors.push(`Total entries ${totalCount} is below minimum 1,000`);
  }

  return { errors, baseEntries: allEntries, expansionEntries };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { errors, baseEntries, expansionEntries } = await loadAndValidateDataset();
  if (errors.length > 0) {
    console.error(`Dataset validation failed with ${errors.length} error(s):`);
    for (const err of errors.slice(0, 60)) {
      console.error('  -', err);
    }
    if (errors.length > 60) {
      console.error(`  ...and ${errors.length - 60} more.`);
    }
    process.exit(1);
  }
  console.log(
    `Dataset valid! Base entries: ${baseEntries.length}, Expansions: ${expansionEntries.length}, Total: ${
      baseEntries.length + expansionEntries.length
    }`
  );
}
