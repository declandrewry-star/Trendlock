#!/usr/bin/env node
/**
 * Validates and compiles data/years/2000.json .. 2026.json (+ data/expansions/*.json)
 * into src/data/trends.json, arranged in stratified 200-item Season blocks so each
 * 40-day season contains 160 Standard + 40 Boss items spanning all decades & categories.
 * Appending expansions never alters prior Season blocks.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { loadAndValidateDataset } from './validateDataset.mjs';

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, 'src', 'data', 'trends.json');
const DB_DIR = path.join(ROOT, 'public', 'db');
const SEASON_SIZE = 200;

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, seedStr) {
  const copy = [...arr];
  const rand = mulberry32(hashString(seedStr));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getDecade(dateStr) {
  const y = Number(dateStr.slice(0, 4));
  if (y < 2010) return '2000s';
  if (y < 2020) return '2010s';
  return '2020s';
}

function smoothStratified(items, seedPrefix) {
  // Distribute every (decade, category) bucket proportionally across [0, 1)
  // so smaller decades (e.g. 2020s) never starve late seasons.
  const buckets = new Map();
  for (const item of items) {
    const key = `${getDecade(item.date)}::${item.category}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  const keys = [...buckets.keys()].sort();
  const positioned = [];
  for (let keyIdx = 0; keyIdx < keys.length; keyIdx++) {
    const k = keys[keyIdx];
    const shuffled = seededShuffle(buckets.get(k), `${seedPrefix}::${k}`);
    const len = shuffled.length;
    for (let idx = 0; idx < len; idx++) {
      const pos = (idx + 0.25 + ((keyIdx + 0.5) / keys.length) * 0.5) / len;
      positioned.push({
        item: shuffled[idx],
        pos,
        tie: keyIdx * 10000 + idx,
      });
    }
  }
  positioned.sort((a, b) => a.pos - b.pos || a.tie - b.tie);
  return positioned.map((entry) => entry.item);
}

function packIntoSeasons(entries, seedTag) {
  const standards = smoothStratified(
    entries.filter((e) => e.difficulty <= 3),
    `${seedTag}-std`
  );
  const bosses = smoothStratified(
    entries.filter((e) => e.difficulty >= 4),
    `${seedTag}-boss`
  );

  const fullSeasonCount = Math.min(
    Math.floor(standards.length / 160),
    Math.floor(bosses.length / 40)
  );

  const result = [];
  let stdIdx = 0;
  let bossIdx = 0;

  for (let s = 0; s < fullSeasonCount; s++) {
    const seasonStd = standards.slice(stdIdx, stdIdx + 160);
    const seasonBoss = bosses.slice(bossIdx, bossIdx + 40);
    stdIdx += 160;
    bossIdx += 40;
    const block = seededShuffle([...seasonStd, ...seasonBoss], `${seedTag}-season-${s}`);
    result.push(...block);
  }

  // Remaining items go into the tail season cleanly
  const remaining = seededShuffle(
    [...standards.slice(stdIdx), ...bosses.slice(bossIdx)],
    `${seedTag}-tail`
  );
  result.push(...remaining);

  return result;
}

async function main() {
  const { errors, baseEntries, expansionEntries } = await loadAndValidateDataset();
  if (errors.length > 0) {
    console.error(`Build aborted: ${errors.length} dataset validation error(s).`);
    for (const err of errors.slice(0, 40)) console.error('  -', err);
    process.exit(1);
  }

  const packedBase = packIntoSeasons(baseEntries, 'trendlock-season-blocks-v1');
  const packedExpansions =
    expansionEntries.length > 0
      ? packIntoSeasons(expansionEntries, 'trendlock-expansions-v1')
      : [];

  const compiled = [...packedBase, ...packedExpansions];
  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(compiled, null, 2));

  const latestDate = compiled.reduce(
    (max, item) => (item.date > max ? item.date : max),
    '2000-01-01'
  );
  const seasons = Math.ceil(compiled.length / SEASON_SIZE);
  const manifest = {
    version: 1,
    updatedAt: new Date().toISOString(),
    totalEntries: compiled.length,
    baseEntries: baseEntries.length,
    expansionEntries: expansionEntries.length,
    latestDate,
    seasons,
  };

  await fs.mkdir(DB_DIR, { recursive: true });
  await fs.writeFile(path.join(DB_DIR, 'trends.json'), JSON.stringify(compiled));
  await fs.writeFile(
    path.join(DB_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  );

  console.log(
    `Built src/data/trends.json & public/db/trends.json: ${compiled.length} entries across ${seasons} season block(s).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
