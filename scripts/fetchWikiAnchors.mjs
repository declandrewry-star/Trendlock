#!/usr/bin/env node
/**
 * Fetches authoritative ground-truth historical anchors from Wikipedia MediaWiki API
 * and Wikimedia Pageviews API into scratch/wiki_anchors/ for 2000..2026.
 * Polite User-Agent, concurrency <= 4, automatic retries.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR =
  process.argv[2] ||
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/c606532d-b1c9-4a2f-9bac-ab915a927701/scratch/wiki_anchors';

const USER_AGENT = 'TrendLockDataBot/1.0 (https://github.com/declandrewry-star/Trendlock)';
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const EXCLUDED_ARTICLES = new Set([
  'Main_Page', 'Special:Search', 'Special:CreateAccount', 'Special:Watchlist',
  'Wikipedia:Featured_pictures', 'Wikipedia:Main_Page', '.xxx', 'Bible',
  'United_States', 'Deaths_in_2020', 'Deaths_in_2021', 'Deaths_in_2022',
  'Deaths_in_2023', 'Deaths_in_2024', 'Deaths_in_2025', 'Deaths_in_2026',
  'Cleopatra', 'Elizabeth_II', 'Google', 'YouTube', 'Facebook', 'Instagram',
  'Twitter', 'Pornhub', 'XVideos', 'XNXX', 'XHamster', 'OnlyFans',
]);

async function fetchJson(url, retries = 4) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await new Promise((r) => setTimeout(r, 120));
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      });
      if (res.status === 404) return null;
      if (!res.ok) {
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          await new Promise((r) => setTimeout(r, 1200 * attempt));
          continue;
        }
        return null;
      }
      return await res.json();
    } catch {
      if (attempt === retries) return null;
      await new Promise((r) => setTimeout(r, 900 * attempt));
    }
  }
  return null;
}

function stripWikiMarkup(raw) {
  return raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^/]*\/>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{cite[^}]*\}\}/gi, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\{\{(?:nowrap|small|date|dts|sortname|flagicon|flag|U\.S\.|US)\|?([^}]*)\}\}/gi, '$1')
    .replace(/\{\{[^}]+\}\}/g, '')
    .replace(/'''?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtml(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWikiParseWikitext(title) {
  const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&redirects=1&format=json`;
  const data = await fetchJson(url);
  return data?.parse?.wikitext?.['*'] || null;
}

async function fetchWikiParseHtml(title) {
  const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=text&redirects=1&format=json`;
  const data = await fetchJson(url);
  return data?.parse?.text?.['*'] || null;
}

function extractDatedLinesFromWikitext(wikitext, maxLines = 180) {
  if (!wikitext) return [];
  const monthPattern = new RegExp(`\\b(${MONTHS.join('|')})\\s+\\d{1,2}\\b`);
  const altPattern = new RegExp(`\\b\\d{1,2}\\s+(${MONTHS.join('|')})\\b`);
  const lines = wikitext.split('\n');
  const results = [];
  let currentMonth = '';

  for (const line of lines) {
    const headingMatch = line.match(/^={2,4}\s*(.+?)\s*={2,4}$/);
    if (headingMatch) {
      const h = headingMatch[1].trim();
      if (h === 'Births' || h === 'Deaths' || h === 'Nobel Prizes' || h === 'References' || h === 'See also') {
        if (results.length > 30) break;
      }
      for (const m of MONTHS) {
        if (h.includes(m)) currentMonth = m;
      }
      continue;
    }
    if (!line.startsWith('*')) continue;
    const cleaned = stripWikiMarkup(line.replace(/^\*+\s*/, ''));
    if (cleaned.length < 18 || cleaned.length > 360) continue;
    if (monthPattern.test(cleaned) || altPattern.test(cleaned)) {
      results.push(cleaned);
    } else if (currentMonth && /^\d{1,2}\s*[-–:]/.test(cleaned)) {
      results.push(`${currentMonth} ${cleaned}`);
    }
    if (results.length >= maxLines) break;
  }
  return results;
}

function extractTableDatesFromWikitext(wikitext, maxItems = 100) {
  if (!wikitext) return [];
  const lines = wikitext.split('\n');
  const results = [];
  let curMonth = '';
  let curDay = '';
  const monthRegex = new RegExp(`^\\s*\\|[^|]*\\b(${MONTHS.join('|')})\\b`);
  for (const line of lines) {
    const hMatch = line.match(/^={2,4}\s*([^=]+?)\s*={2,4}$/);
    if (hMatch) {
      for (const m of MONTHS) {
        if (hMatch[1].includes(m)) curMonth = m;
      }
    }
    const mMatch = line.match(monthRegex);
    if (mMatch) {
      curMonth = mMatch[1];
    }
    if (line.includes('[[') && (curMonth || MONTHS.some((m) => line.includes(m)))) {
      const cleaned = stripWikiMarkup(line.replace(/^[|!*\s-]+/, ''));
      if (cleaned.length > 8 && cleaned.length < 220) {
        const dayMatch = cleaned.match(/\b(\d{1,2})\b/);
        if (dayMatch) curDay = dayMatch[1];
        if (MONTHS.some((m) => cleaned.includes(m))) {
          results.push(cleaned);
        } else if (curMonth && curDay) {
          results.push(`${curMonth} ${curDay}: ${cleaned}`);
        }
      }
    }
    if (results.length >= maxItems) break;
  }
  return results;
}

async function fetchMonthlyTopViews(year, monthNum) {
  const mm = String(monthNum).padStart(2, '0');
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${year}/${mm}/all-days`;
  const data = await fetchJson(url);
  const articles = data?.items?.[0]?.articles;
  if (!Array.isArray(articles)) return [];
  return articles
    .filter((a) => {
      const t = a.article;
      if (!t || EXCLUDED_ARTICLES.has(t)) return false;
      if (/^(Special|Wikipedia|Portal|File|Help|Category|Template|Talk|Draft|List_of_.*deaths|Deaths_in_)/i.test(t)) return false;
      if (/porn|sex|xxx/i.test(t)) return false;
      return true;
    })
    .slice(0, 22)
    .map((a) => ({ article: a.article.replace(/_/g, ' '), views: a.views }));
}

async function fetchPortalCurrentEventsForYear(year) {
  const out = {};
  for (let m = 0; m < 12; m++) {
    const title = `Portal:Current_events/${MONTHS[m]}_${year}`;
    const html = await fetchWikiParseHtml(title);
    if (!html) continue;
    // Extract day blocks using vevent / current-events-content
    const dayMatches = [...html.matchAll(/<div[^>]*class="[^"]*vevent[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi)];
    const events = [];
    if (dayMatches.length > 0) {
      for (const match of dayMatches) {
        const text = stripHtml(match[1]);
        if (text.length > 20) events.push(text.slice(0, 700));
      }
    } else {
      // Fallback: extract list items
      const lis = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
        .map((m) => stripHtml(m[1]))
        .filter((t) => t.length > 24 && !t.startsWith('Portal:') && !t.startsWith('More '));
      events.push(...lis.slice(0, 40));
    }
    out[MONTHS[m]] = events.slice(0, 35);
  }
  return out;
}

async function processYear(year) {
  const yearWiki = await fetchWikiParseWikitext(String(year));
  const filmWiki = await fetchWikiParseWikitext(`${year}_in_film`);
  const gamesWiki = await fetchWikiParseWikitext(`${year}_in_video_games`);
  const sportsWiki = await fetchWikiParseWikitext(`${year}_in_sports`);

  const anchor = {
    year,
    events: extractDatedLinesFromWikitext(yearWiki, 180),
    film: extractTableDatesFromWikitext(filmWiki, 90),
    videoGames: extractTableDatesFromWikitext(gamesWiki, 90),
    sports: extractDatedLinesFromWikitext(sportsWiki, 90),
    topPageviewsByMonth: {},
    currentEventsPortal: {},
  };

  if (year >= 2015) {
    const startMonth = year === 2015 ? 7 : 1;
    const endMonth = 12;
    for (let m = startMonth; m <= endMonth; m++) {
      const top = await fetchMonthlyTopViews(year, m);
      if (top.length > 0) {
        anchor.topPageviewsByMonth[MONTHS[m - 1]] = top;
      }
    }
  }

  // Fetch Current Events Portal for 2024..2026 (especially critical for 2026 up to Dec 13)
  if (year >= 2024) {
    anchor.currentEventsPortal = await fetchPortalCurrentEventsForYear(year);
  }

  await fs.writeFile(path.join(OUT_DIR, `${year}.json`), JSON.stringify(anchor, null, 2));
  console.log(
    `Saved ${year}: events=${anchor.events.length}, film=${anchor.film.length}, games=${anchor.videoGames.length}, sports=${anchor.sports.length}, pageviewMonths=${Object.keys(anchor.topPageviewsByMonth).length}, portalMonths=${Object.keys(anchor.currentEventsPortal).length}`
  );
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const yearsArg = process.argv.find((a) => a.startsWith('--years='));
  const targetYears = yearsArg
    ? yearsArg.replace('--years=', '').split(',').map(Number).filter(Boolean)
    : Array.from({ length: 27 }, (_, i) => 2000 + i);

  if (!yearsArg) {
    const phenomenaHtml = await fetchWikiParseHtml('List_of_internet_phenomena');
    if (phenomenaHtml) {
      const items = [...phenomenaHtml.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
        .map((m) => stripHtml(m[1]))
        .filter((t) => t.length > 20 && !t.includes('↑') && !t.startsWith('v t e'));
      await fs.writeFile(
        path.join(OUT_DIR, 'internet_phenomena.json'),
        JSON.stringify({ count: items.length, items: items.slice(0, 600) }, null, 2)
      );
      console.log(`Saved internet_phenomena.json (${items.length} raw items)`);
    }
  }

  for (const y of targetYears) {
    await processYear(y);
  }
  console.log('Done fetching all requested Wikipedia & Wikimedia anchors.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
