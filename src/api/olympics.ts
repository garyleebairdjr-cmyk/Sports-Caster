/**
 * Olympic Games data. Medal tables and Games facts are parsed from Wikipedia's
 * public API (CORS-enabled via origin=*), which is the most complete free source.
 */
import { getJson, rethrowStall } from './http';

const WIKI = 'https://en.wikipedia.org/w/api.php';

export type Season = 'summer' | 'winter';

export interface OlympicGames {
  slug: string;
  year: number;
  season: Season;
  city: string;
  country: string;
  /** ISO 3166-1 alpha-2 of host country, for flag */
  iso: string;
  cancelled?: boolean;
}

const S = (year: number, city: string, country: string, iso: string, cancelled = false): OlympicGames => ({ slug: `${year}-summer`, year, season: 'summer', city, country, iso, cancelled });
const W = (year: number, city: string, country: string, iso: string): OlympicGames => ({ slug: `${year}-winter`, year, season: 'winter', city, country, iso });

export const GAMES: OlympicGames[] = [
  S(2032, 'Brisbane', 'Australia', 'au'), S(2028, 'Los Angeles', 'United States', 'us'),
  S(2024, 'Paris', 'France', 'fr'), S(2020, 'Tokyo', 'Japan', 'jp'), S(2016, 'Rio de Janeiro', 'Brazil', 'br'),
  S(2012, 'London', 'Great Britain', 'gb'), S(2008, 'Beijing', 'China', 'cn'), S(2004, 'Athens', 'Greece', 'gr'),
  S(2000, 'Sydney', 'Australia', 'au'), S(1996, 'Atlanta', 'United States', 'us'), S(1992, 'Barcelona', 'Spain', 'es'),
  S(1988, 'Seoul', 'South Korea', 'kr'), S(1984, 'Los Angeles', 'United States', 'us'), S(1980, 'Moscow', 'Soviet Union', 'ru'),
  S(1976, 'Montreal', 'Canada', 'ca'), S(1972, 'Munich', 'West Germany', 'de'), S(1968, 'Mexico City', 'Mexico', 'mx'),
  S(1964, 'Tokyo', 'Japan', 'jp'), S(1960, 'Rome', 'Italy', 'it'), S(1956, 'Melbourne', 'Australia', 'au'),
  S(1952, 'Helsinki', 'Finland', 'fi'), S(1948, 'London', 'Great Britain', 'gb'), S(1936, 'Berlin', 'Germany', 'de'),
  S(1932, 'Los Angeles', 'United States', 'us'), S(1928, 'Amsterdam', 'Netherlands', 'nl'), S(1924, 'Paris', 'France', 'fr'),
  S(1920, 'Antwerp', 'Belgium', 'be'), S(1912, 'Stockholm', 'Sweden', 'se'), S(1908, 'London', 'Great Britain', 'gb'),
  S(1904, 'St. Louis', 'United States', 'us'), S(1900, 'Paris', 'France', 'fr'), S(1896, 'Athens', 'Greece', 'gr'),
  W(2030, 'French Alps', 'France', 'fr'), W(2026, 'Milan–Cortina', 'Italy', 'it'), W(2022, 'Beijing', 'China', 'cn'),
  W(2018, 'Pyeongchang', 'South Korea', 'kr'), W(2014, 'Sochi', 'Russia', 'ru'), W(2010, 'Vancouver', 'Canada', 'ca'),
  W(2006, 'Turin', 'Italy', 'it'), W(2002, 'Salt Lake City', 'United States', 'us'), W(1998, 'Nagano', 'Japan', 'jp'),
  W(1994, 'Lillehammer', 'Norway', 'no'), W(1992, 'Albertville', 'France', 'fr'), W(1988, 'Calgary', 'Canada', 'ca'),
  W(1984, 'Sarajevo', 'Yugoslavia', 'ba'), W(1980, 'Lake Placid', 'United States', 'us'), W(1976, 'Innsbruck', 'Austria', 'at'),
  W(1972, 'Sapporo', 'Japan', 'jp'), W(1968, 'Grenoble', 'France', 'fr'), W(1964, 'Innsbruck', 'Austria', 'at'),
  W(1960, 'Squaw Valley', 'United States', 'us'), W(1956, "Cortina d'Ampezzo", 'Italy', 'it'), W(1952, 'Oslo', 'Norway', 'no'),
  W(1948, 'St. Moritz', 'Switzerland', 'ch'), W(1936, 'Garmisch-Partenkirchen', 'Germany', 'de'),
  W(1932, 'Lake Placid', 'United States', 'us'), W(1928, 'St. Moritz', 'Switzerland', 'ch'), W(1924, 'Chamonix', 'France', 'fr'),
];

export const flagUrl = (iso: string, w = 80) => `https://flagcdn.com/w${w}/${iso}.png`;

export function getGames(slug?: string) {
  return GAMES.find((g) => g.slug === slug);
}

export function isFuture(g: OlympicGames, now = new Date()) {
  // Summer Games end in August, Winter in February.
  const end = new Date(g.year, g.season === 'summer' ? 7 : 1, 25);
  return end > now;
}

const pageTitle = (g: OlympicGames) => `${g.year} ${g.season === 'summer' ? 'Summer' : 'Winter'} Olympics`;

async function parsePage(page: string): Promise<Document> {
  const url = `${WIKI}?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&formatversion=2&redirects=1&origin=*`;
  const d = await getJson(url);
  if (d.error) throw new Error(d.error.info ?? 'Page not found');
  const doc = new DOMParser().parseFromString(d.parse.text, 'text/html');
  // Strip inline styles/citations and make line breaks readable as separators.
  doc.querySelectorAll('style, link, sup.reference, .mw-editsection').forEach((n) => n.remove());
  doc.querySelectorAll('br').forEach((n) => n.replaceWith(doc.createTextNode(', ')));
  doc.querySelectorAll('li').forEach((n) => n.append(doc.createTextNode(', ')));
  return doc;
}

const clean = (s: string | null | undefined) =>
  (s ?? '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[*‡†§]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/,(\s*,)+/g, ',')
    .replace(/\s+,/g, ',')
    .replace(/^[,\s]+|[,\s]+$/g, '')
    .trim();

const absImg = (src?: string | null) => (src ? (src.startsWith('//') ? `https:${src}` : src) : undefined);

/** Best flag image from a cell: the 2x srcset candidate (a size Wikimedia serves), else src. */
function flagFrom(el: Element | null): string | undefined {
  const img = el?.querySelector('img');
  if (!img) return undefined;
  const set = img.getAttribute('srcset')?.split(',').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean);
  return absImg(set?.[set.length - 1] ?? img.getAttribute('src'));
}

export interface MedalRow {
  rank: number;
  noc: string;
  flag?: string;
  /** Wikipedia page for "<NOC> at the <Games>" */
  page?: string;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
  host?: boolean;
}

export interface GamesFacts {
  facts: { label: string; value: string }[];
  emblem?: string;
  summary?: string;
}

function num(s: string) {
  return parseInt(s.replace(/[^\d]/g, ''), 10) || 0;
}

function findMedalTable(doc: Document): HTMLTableElement | undefined {
  const tables = Array.from(doc.querySelectorAll('table.wikitable')) as HTMLTableElement[];
  return tables.find((t) => {
    const head = clean(t.querySelector('tr')?.textContent).toLowerCase();
    return head.includes('gold') && head.includes('silver') && head.includes('bronze') && (head.includes('noc') || head.includes('nation') || head.includes('rank'));
  });
}

export function parseMedalTable(table: HTMLTableElement): { rows: MedalRow[]; totals?: number[] } {
  const rows: MedalRow[] = [];
  let lastRank = 0;
  let totals: number[] | undefined;
  for (const tr of Array.from(table.querySelectorAll('tr')).slice(1)) {
    const th = tr.querySelector('th[scope="row"], th');
    const tds = Array.from(tr.querySelectorAll('td'));
    if (!th) continue;
    const label = clean(th.textContent);
    if (/^totals?/i.test(label)) {
      totals = tds.slice(-4).map((td) => num(td.textContent ?? ''));
      continue;
    }
    // Rank cell precedes the row header unless covered by a rowspan from a tie.
    const before = tds.filter((td) => th.compareDocumentPosition(td) & Node.DOCUMENT_POSITION_PRECEDING);
    if (before.length) lastRank = num(before[0].textContent ?? '') || lastRank;
    const medals = tds.filter((td) => !before.includes(td)).map((td) => num(td.textContent ?? ''));
    if (medals.length < 4) continue;
    const [gold, silver, bronze, total] = medals.slice(-4);
    const a = th.querySelector('a');
    rows.push({
      rank: lastRank,
      noc: clean(a?.textContent) || label,
      flag: flagFrom(th),
      page: a?.getAttribute('href')?.replace(/^\/wiki\//, ''),
      gold, silver, bronze, total,
    });
  }
  return { rows, totals };
}

const HOST_ALIASES: Record<string, string[]> = {
  'Great Britain': ['Great Britain', 'United Kingdom'],
  'Soviet Union': ['Soviet Union'],
  'West Germany': ['West Germany', 'Germany'],
  Yugoslavia: ['Yugoslavia'],
  'South Korea': ['South Korea', 'Korea'],
};

export async function fetchMedalTable(g: OlympicGames): Promise<{ rows: MedalRow[]; totals?: number[] }> {
  const r = await fetchMedalTableRaw(g);
  const names = HOST_ALIASES[g.country] ?? [g.country];
  for (const row of r.rows) row.host = names.includes(row.noc);
  return r;
}

async function fetchMedalTableRaw(g: OlympicGames): Promise<{ rows: MedalRow[]; totals?: number[] }> {
  let doc: Document;
  try {
    doc = await parsePage(`${pageTitle(g)} medal table`);
  } catch (e) {
    rethrowStall(e);
    doc = await parsePage(pageTitle(g));
  }
  const t = findMedalTable(doc);
  if (!t) return { rows: [] };
  return parseMedalTable(t);
}

export async function fetchGamesFacts(g: OlympicGames): Promise<GamesFacts> {
  const doc = await parsePage(pageTitle(g));
  const box = doc.querySelector('table.infobox');
  const facts: { label: string; value: string }[] = [];
  const wanted = /^(host city|motto|nations|athletes|events|opening|closing|opened by|closed by|cauldron|stadium|athlete'?s? oath|torch lighter)/i;
  for (const tr of Array.from(box?.querySelectorAll('tr') ?? [])) {
    const th = tr.querySelector('th.infobox-label, th');
    const td = tr.querySelector('td.infobox-data, td');
    if (!th || !td) continue;
    const label = clean(th.textContent);
    if (!wanted.test(label)) continue;
    td.querySelectorAll('style, .reference, sup').forEach((n) => n.remove());
    facts.push({ label, value: clean(td.textContent) });
  }
  const emblem = absImg(box?.querySelector('img')?.getAttribute('src'));
  const firstP = Array.from(doc.querySelectorAll('.mw-parser-output > p')).find((p) => clean(p.textContent).length > 80);
  return { facts, emblem, summary: clean(firstP?.textContent) };
}

export interface NocMedals {
  bySport?: { sport: string; gold: number; silver: number; bronze: number; total: number }[];
  medalists: { medal: 'gold' | 'silver' | 'bronze'; name: string; sport: string; event: string; date?: string }[];
}

export async function fetchNocMedals(page: string): Promise<NocMedals> {
  const doc = await parsePage(decodeURIComponent(page).replace(/_/g, ' '));
  const tables = Array.from(doc.querySelectorAll('table.wikitable')) as HTMLTableElement[];
  const out: NocMedals = { medalists: [] };
  for (const t of tables) {
    const headCells = Array.from(t.querySelector('tr')?.querySelectorAll('th') ?? []).map((c) => clean(c.textContent).toLowerCase());
    const head = headCells.join('|');
    if (!out.bySport && head.includes('sport') && head.includes('gold') && head.includes('total') && !head.includes('event')) {
      const rows: NonNullable<NocMedals['bySport']> = [];
      for (const tr of Array.from(t.querySelectorAll('tr')).slice(1)) {
        const cells = Array.from(tr.querySelectorAll('th, td')).map((c) => clean(c.textContent));
        if (cells.length < 5 || /^total/i.test(cells[0])) continue;
        const n = cells.slice(-4).map(num);
        rows.push({ sport: cells[0], gold: n[0], silver: n[1], bronze: n[2], total: n[3] });
      }
      if (rows.length) out.bySport = rows;
    }
    if (head.includes('medal') && head.includes('name') && head.includes('event')) {
      const idx = (k: string) => headCells.findIndex((h) => h.includes(k));
      const iMedal = idx('medal'), iName = idx('name'), iSport = idx('sport'), iEvent = idx('event'), iDate = idx('date');
      for (const tr of Array.from(t.querySelectorAll('tr')).slice(1)) {
        const cells = Array.from(tr.querySelectorAll('th, td'));
        if (cells.length < headCells.length) continue;
        const m = clean(cells[iMedal]?.textContent).toLowerCase();
        const medal = m.includes('gold') ? 'gold' : m.includes('silver') ? 'silver' : m.includes('bronze') ? 'bronze' : undefined;
        if (!medal) continue;
        out.medalists.push({
          medal,
          name: clean(cells[iName]?.textContent),
          sport: clean(cells[iSport]?.textContent),
          event: clean(cells[iEvent]?.textContent),
          date: iDate >= 0 ? clean(cells[iDate]?.textContent) : undefined,
        });
      }
    }
  }
  return out;
}

export async function fetchAllTimeTable(season: Season): Promise<{ rows: MedalRow[] }> {
  const doc = await parsePage('All-time Olympic Games medal table');
  const tables = Array.from(doc.querySelectorAll('table.wikitable')) as HTMLTableElement[];
  // The main table has Summer / Winter / Combined column groups.
  const main = tables.find((t) => /summer/i.test(t.textContent ?? '') && /winter/i.test(t.querySelector('tr')?.textContent ?? ''));
  if (!main) return { rows: [] };
  const rows: MedalRow[] = [];
  for (const tr of Array.from(main.querySelectorAll('tr'))) {
    const th = tr.querySelector('th');
    const tds = Array.from(tr.querySelectorAll('td')).map((td) => num(td.textContent ?? ''));
    if (!th || tds.length < 15) continue;
    const label = clean(th.textContent);
    if (/^totals?/i.test(label)) continue;
    // Layout: [games, G, S, B, T] summer, [games, G, S, B, T] winter, [games, G, S, B, T] combined
    const off = season === 'summer' ? 0 : 5;
    const [, gold, silver, bronze, total] = tds.slice(off, off + 5);
    if (!total) continue;
    const a = th.querySelector('a');
    rows.push({
      rank: 0,
      noc: clean(a?.textContent) || label.replace(/\(.*?\)/g, '').trim(),
      flag: flagFrom(th),
      gold, silver, bronze, total,
    });
  }
  rows.sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze);
  rows.forEach((r, i) => (r.rank = i + 1));
  return { rows };
}
