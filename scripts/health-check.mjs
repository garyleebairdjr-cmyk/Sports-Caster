// Checks that every data feed still answers in the shape the app relies on.
// Exit 0: all fine. Exit 1: a feed is broken. Exit 2: feeds refused this server (inconclusive).
import { writeFileSync } from 'node:fs';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports';
const WEB = 'https://site.web.api.espn.com/apis';
const CORE = 'https://sports.core.api.espn.com/v2/sports';
const wiki = (p) => `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(p)}&prop=text&format=json&formatversion=2&redirects=1&origin=*`;
const some = (v) => Array.isArray(v) && v.length > 0;

export const CHECKS = [
  ['Scores (NFL)', `${SITE}/football/nfl/scoreboard?dates=20251005`, (d) => some(d.events) && some(d.events[0].competitions?.[0]?.competitors)],
  ['Scores (MLB)', `${SITE}/baseball/mlb/scoreboard?dates=20250919`, (d) => some(d.events)],
  ['Scores (Premier League)', `${SITE}/soccer/eng.1/scoreboard?dates=20251004`, (d) => some(d.events)],
  ['Game page', `${SITE}/baseball/mlb/summary?event=401809303`, (d) => some(d.boxscore?.players) && some(d.header?.competitions)],
  ['Standings', 'https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings', (d) => some(d.children?.[0]?.standings?.entries)],
  ['Teams', `${SITE}/football/nfl/teams?limit=1000`, (d) => some(d.sports?.[0]?.leagues?.[0]?.teams)],
  ['Team page', `${SITE}/football/nfl/teams/12`, (d) => Boolean(d.team?.displayName)],
  ['Team roster', `${SITE}/football/nfl/teams/12/roster`, (d) => some(d.athletes)],
  ['Player', `${WEB}/common/v3/sports/football/nfl/athletes/3139477`, (d) => Boolean(d.athlete?.displayName)],
  ['Player game log', `${WEB}/common/v3/sports/football/nfl/athletes/3139477/gamelog?season=2019`, (d) => some(d.seasonTypes) && Boolean(d.events)],
  ['Player search', `${WEB}/search/v2?query=tom%20brady&limit=5&type=player`, (d) => some(d.results?.find((r) => r.type === 'player')?.contents)],
  ['Past-season stats', `${WEB}/common/v3/sports/football/nfl/statistics/byathlete?isqualified=false&limit=10&season=2015&seasontype=2&page=1`, (d) => some(d.athletes) && some(d.categories) && d.pagination?.count > 0],
  ['Career history', `${CORE}/football/leagues/nfl/athletes/2330/statisticslog?limit=200`, (d) => some(d.entries) && some(d.entries[0].statistics)],
  ['News', `${SITE}/football/nfl/news?limit=3`, (d) => some(d.articles)],
  ['Olympic medal table', wiki('2024 Summer Olympics medal table'), (d) => /wikitable/.test(d.parse?.text ?? '') && /Gold/.test(d.parse.text)],
];

export const classify = (results) => {
  const broken = results.filter((r) => r.state === 'broken');
  const refused = results.filter((r) => r.state === 'refused');
  return { broken, refused, code: broken.length ? 1 : refused.length ? 2 : 0 };
};

async function check([name, url, ok], wait = 15000) {
  let last;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, wait * i));
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'SportsCaster-health-check' }, signal: AbortSignal.timeout(60000) });
      // This server being blocked or throttled says nothing about users.
      if ([401, 403, 429, 999].includes(res.status)) { last = { name, state: 'refused', why: `HTTP ${res.status}` }; continue; }
      if (!res.ok) { last = { name, state: 'broken', why: `HTTP ${res.status}` }; continue; }
      if (ok(await res.json())) return { name, state: 'ok' };
      last = { name, state: 'broken', why: 'the data no longer has the expected shape' };
    } catch (e) {
      last = { name, state: 'broken', why: e.name === 'TimeoutError' ? 'timed out' : e.message };
    }
  }
  return last;
}

if (process.argv[1]?.endsWith('health-check.mjs')) {
  const results = [];
  for (const c of CHECKS) {
    const r = await check(c);
    results.push(r);
    console.log(`${r.state.padEnd(8)} ${r.name}${r.why ? ` (${r.why})` : ''}`);
  }
  const { broken, refused, code } = classify(results);
  writeFileSync('health.md', [
    broken.length ? `These feeds failed three tries:\n\n${broken.map((r) => `- **${r.name}:** ${r.why}`).join('\n')}` : '',
    refused.length ? `Could not be checked (the feed refused GitHub's server):\n\n${refused.map((r) => `- ${r.name}: ${r.why}`).join('\n')}` : '',
  ].filter(Boolean).join('\n\n'));
  process.exitCode = code;
}
