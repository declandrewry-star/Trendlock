#!/usr/bin/env node
/**
 * Quick verification utility:
 *   node scripts/verifyEventDate.mjs pageviews "The_Dress" 20150220 20150305
 *   node scripts/verifyEventDate.mjs search "Barbenheimer release date"
 *   node scripts/verifyEventDate.mjs article "COVID-19_lockdowns"
 */

const USER_AGENT = 'TrendLockDataBot/1.0 (https://github.com/declandrewry-star/Trendlock)';

async function main() {
  const [, , cmd, arg1, arg2, arg3] = process.argv;
  if (!cmd || !arg1) {
    console.error('Usage: verifyEventDate.mjs <pageviews|search|article|portal> <arg1> [arg2] [arg3]');
    process.exit(1);
  }

  if (cmd === 'pageviews') {
    const article = arg1.replace(/ /g, '_');
    const start = arg2 || '20240101';
    const end = arg3 || '20241231';
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(article)}/daily/${start}/${end}`;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) {
      console.error('HTTP', res.status, url);
      process.exit(1);
    }
    const data = await res.json();
    const sorted = [...(data.items || [])].sort((a, b) => b.views - a.views).slice(0, 10);
    console.log(JSON.stringify(sorted.map((i) => ({ date: `${i.timestamp.slice(0, 4)}-${i.timestamp.slice(4, 6)}-${i.timestamp.slice(6, 8)}`, views: i.views })), null, 2));
  } else if (cmd === 'search') {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(arg1)}&srlimit=6&format=json`;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    const data = await res.json();
    const hits = (data?.query?.search || []).map((s) => ({
      title: s.title,
      snippet: s.snippet.replace(/<[^>]+>/g, ''),
    }));
    console.log(JSON.stringify(hits, null, 2));
  } else if (cmd === 'article') {
    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(arg1)}&format=json`;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    console.log(pages[0]?.extract?.slice(0, 1800) || 'Not found');
  } else if (cmd === 'portal') {
    // arg1 e.g. "2026_November_15" or "November_2026"
    const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(`Portal:Current_events/${arg1}`)}&prop=text&redirects=1&format=json`;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    const data = await res.json();
    const html = data?.parse?.text?.['*'] || '';
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    console.log(text.slice(0, 2500));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
