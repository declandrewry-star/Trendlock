#!/usr/bin/env node
/**
 * Rewrites `coTrending` for every entry in data/years/2000.json .. 2026.json
 * so both clues are genuinely UNRELATED real events from nearby dates in the same year
 * (preferring different categories, recognizable events, zero shared keywords, and zero year/month spoilers).
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const YEARS_DIR = path.join(ROOT, 'data', 'years');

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

const YEAR_REGEX = /\b20[0-2][0-9]\b/g;
const MONTH_REGEX =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi;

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

function dayNum(dateStr) {
  return Date.parse(`${dateStr}T00:00:00Z`) / 86400000;
}

function sanitizeClueTitle(title) {
  let s = title
    .replace(YEAR_REGEX, '')
    .replace(MONTH_REGEX, (m) => (m.toLowerCase() === 'march' ? 'Rally' : ''))
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.:;!?])/g, '$1')
    .trim();

  // Only trim very long titles cleanly without cutting mid-phrase
  if (s.length > 68) {
    const words = s.split(' ');
    let acc = '';
    for (const w of words) {
      const next = acc ? `${acc} ${w}` : w;
      if (next.length > 68) break;
      acc = next;
    }
    s = acc.replace(/\s+(in|on|at|to|of|for|with|and|the|a|an|as|by|from|into)$/i, '').trim();
  }
  return s;
}

async function main() {
  let totalUpdated = 0;
  let maxGap = 0;

  for (let year = 2000; year <= 2026; year++) {
    const filePath = path.join(YEARS_DIR, `${year}.json`);
    const entries = JSON.parse(await fs.readFile(filePath, 'utf8'));
    const kwMap = new Map(
      entries.map((e) => [e.id, extractKeywords(`${e.title} ${e.blurb}`)])
    );

    const updated = entries.map((entry) => {
      const myKw = kwMap.get(entry.id);
      const myDay = dayNum(entry.date);

      const candidates = entries
        .filter((other) => {
          if (other.id === entry.id) return false;
          const otherKw = kwMap.get(other.id);
          if (hasOverlap(myKw, otherKw)) return false;
          const clean = sanitizeClueTitle(other.title);
          if (clean.length < 6) return false;
          if (YEAR_REGEX.test(clean) || MONTH_REGEX.test(clean)) return false;
          return true;
        })
        .map((other) => {
          const gap = Math.abs(dayNum(other.date) - myDay);
          const sameCatPenalty = other.category === entry.category ? 28 : 0;
          const diffPenalty = (other.difficulty - 1) * 5;
          return {
            other,
            gap,
            score: gap + sameCatPenalty + diffPenalty,
            label: sanitizeClueTitle(other.title),
          };
        })
        .sort((a, b) => a.score - b.score || a.gap - b.gap);

      const first = candidates[0];
      const second =
        candidates.find(
          (c) =>
            c.other.id !== first.other.id &&
            c.label.toLowerCase() !== first.label.toLowerCase() &&
            c.other.category !== first.other.category &&
            !hasOverlap(kwMap.get(first.other.id), kwMap.get(c.other.id))
        ) ??
        candidates.find(
          (c) =>
            c.other.id !== first.other.id &&
            c.label.toLowerCase() !== first.label.toLowerCase()
        );

      if (!first || !second) {
        throw new Error(`Could not find 2 unrelated peers for ${entry.id} (${year})`);
      }

      maxGap = Math.max(maxGap, first.gap, second.gap);
      totalUpdated++;
      return {
        ...entry,
        coTrending: [first.label, second.label],
      };
    });

    await fs.writeFile(filePath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
  }

  console.log(`Updated coTrending clues for ${totalUpdated} entries (max peer gap: ${maxGap} days).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
