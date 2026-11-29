/**
 * Historical / relational data: player search, career (team-by-season)
 * timelines, past-season rosters and teammate graphs. Backed by ESPN's
 * public "core" API, which exposes season-scoped rosters back to the 2000s.
 */
import type { SportKind } from '../config/leagues';
import { LEAGUES } from '../config/leagues';
import { HttpError, StallError, getJson, rethrowStall } from './http';
import { currentSeason } from '../lib/seasons';
import { loadSeason, saveSeason } from '../lib/seasonStore';

const CORE = 'https://sports.core.api.espn.com/v2/sports';
const SEARCH = 'https://site.web.api.espn.com/apis/search/v2';
const WEB = 'https://site.web.api.espn.com/apis/common/v3/sports';

// ── Utilities ─────────────────────────────────────────────────────────────

const memo = new Map<string, Promise<any>>();

/** Cached JSON GET. Failed requests are evicted so they can be retried. */
function cached<T = any>(url: string): Promise<T> {
  const u = url.replace(/^http:/, 'https:').replace('espn.pvt', 'espn.com');
  let p = memo.get(u);
  if (!p) {
    p = getJson<T>(u).catch((e) => {
      memo.delete(u);
      throw e;
    });
    memo.set(u, p);
  }
  return p;
}

/**
 * Run async work with bounded concurrency, reporting progress. Failures yield
 * undefined, except a stall: that starts no more work and rejects, because
 * hundreds of requests each waiting to time out would take many minutes.
 */
export async function pool<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>, onProgress?: (done: number, total: number) => void): Promise<(R | undefined)[]> {
  const out: (R | undefined)[] = new Array(items.length);
  let next = 0;
  let done = 0;
  let stall: StallError | undefined;
  const worker = async () => {
    while (next < items.length && !stall) {
      const i = next++;
      try {
        out[i] = await fn(items[i]);
      } catch (e) {
        if (e instanceof StallError) stall = e;
        out[i] = undefined;
      }
      onProgress?.(++done, items.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (stall) throw stall;
  return out;
}

/**
 * Like pool(), but a failure is never mistaken for missing data: "not found" (404)
 * yields undefined, and anything else rejects once the rest have finished, so a
 * retry only repeats what failed.
 */
export async function poolStrict<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>, onProgress?: (done: number, total: number) => void): Promise<(R | undefined)[]> {
  let failed = 0;
  const out = await pool(items, limit, async (t) => {
    try {
      return await fn(t);
    } catch (e) {
      rethrowStall(e);
      if (!(e instanceof HttpError && e.status === 404)) failed++;
      return undefined;
    }
  }, onProgress);
  if (failed) throw new Error(`${failed} of ${items.length} requests failed`);
  return out;
}

const is404 = (e: unknown) => e instanceof HttpError && e.status === 404;

/** Finished seasons are safe to keep on the device. */
const isFinished = (sport: SportKind, year: number) => year < currentSeason(sport);

const refId = (ref: string | undefined, kind: string) => ref?.match(new RegExp(`${kind}/([^/?]+)`))?.[1];
const refLeague = (ref?: string) => ref?.match(/leagues\/([^/?]+)/)?.[1];

export const sportPath = (s: SportKind) => (s === 'soccer' ? 'soccer' : s === 'baseball' ? 'baseball' : 'football');

export function seasonLabel(sport: SportKind, year: number) {
  return sport === 'soccer' ? `${year}–${String((year + 1) % 100).padStart(2, '0')}` : String(year);
}

export function leagueName(slug?: string) {
  if (!slug) return '';
  return LEAGUES.find((l) => l.espnLeague === slug)?.short ?? slug.toUpperCase();
}

// ── Search ────────────────────────────────────────────────────────────────

export interface PlayerHit {
  id: string;
  name: string;
  sport: SportKind;
  league: string;
  team?: string;
  headshot?: string;
}

const SEARCH_SPORTS: SportKind[] = ['soccer', 'baseball', 'football'];

export async function searchPlayers(query: string, sport?: SportKind): Promise<PlayerHit[]> {
  if (query.trim().length < 2) return [];
  const d = await cached(`${SEARCH}?query=${encodeURIComponent(query.trim())}&limit=40&type=player`);
  const contents: any[] = (d.results ?? []).filter((r: any) => r.type === 'player').flatMap((r: any) => r.contents ?? []);
  return contents
    .filter((c) => SEARCH_SPORTS.includes(c.sport) && (!sport || c.sport === sport))
    .map((c) => ({
      id: c.uid?.match(/a:(\d+)/)?.[1] ?? '',
      name: c.displayName,
      sport: c.sport as SportKind,
      league: c.defaultLeagueSlug ?? '',
      team: c.subtitle,
      headshot: c.image?.default,
    }))
    .filter((h) => h.id);
}

// ── Season-scoped entities ────────────────────────────────────────────────

export interface SeasonTeam {
  id: string;
  league: string;
  name: string;
  abbreviation?: string;
  logo?: string;
  color?: string;
}

export async function fetchSeasonTeam(sport: SportKind, league: string, year: number, teamId: string): Promise<SeasonTeam> {
  try {
    const t = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/seasons/${year}/teams/${teamId}`);
    return {
      id: teamId,
      league,
      name: t.displayName ?? t.name,
      abbreviation: t.abbreviation,
      logo: t.logos?.[0]?.href,
      color: t.color ? `#${t.color}` : undefined,
    };
  } catch (e) {
    rethrowStall(e);
    const t = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/teams/${teamId}`);
    return { id: teamId, league, name: t.displayName ?? t.name, abbreviation: t.abbreviation, logo: t.logos?.[0]?.href, color: t.color ? `#${t.color}` : undefined };
  }
}

export interface SeasonPlayer {
  id: string;
  name: string;
  position?: string;
  jersey?: string;
  headshot?: string;
  age?: number;
}

export async function fetchSeasonAthlete(sport: SportKind, league: string, year: number, id: string): Promise<SeasonPlayer> {
  const a = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/seasons/${year}/athletes/${id}`);
  return {
    id,
    name: a.displayName ?? a.fullName,
    position: a.position?.abbreviation,
    jersey: a.jersey,
    headshot: a.headshot?.href,
    age: a.age,
  };
}

/**
 * US leagues: ESPN's core "season roster" endpoints return today's roster, so
 * historical rosters are rebuilt from the season-wide per-athlete statistics
 * index, which records the team each player played for that season.
 * (Players traded mid-season are credited to their final team.)
 */
/** NFL passer rating (or NCAA passing efficiency) from raw passing totals. */
export function passerRating(cmp: number, att: number, yds: number, td: number, int: number, college = false): number | undefined {
  if (!att) return undefined;
  if (college) return (8.4 * yds + 330 * td + 100 * cmp - 200 * int) / att;
  const c = (x: number) => Math.max(0, Math.min(2.375, x));
  const a = c((cmp / att - 0.3) * 5);
  const b = c((yds / att - 3) * 0.25);
  const t = c((td / att) * 20);
  const i = c(2.375 - (int / att) * 25);
  return ((a + b + t + i) / 6) * 100;
}

/** Stats computed locally because the feed omits or misreports them ("derived.*"). */
function addDerived(stats: Record<string, string>, league: string) {
  const n = (k: string) => parseFloat((stats[k] ?? '').replace(/,/g, ''));
  const att = n('passing.passingAttempts');
  if (att > 0) {
    const r = passerRating(n('passing.completions') || 0, att, n('passing.passingYards') || 0, n('passing.passingTouchdowns') || 0, n('passing.interceptions') || 0, league.startsWith('college'));
    if (r !== undefined) stats['derived.passerRating'] = r.toFixed(1);
  }
}

export interface IndexedPlayer extends SeasonPlayer {
  teamIds: string[];
  /** Season totals keyed "category.statName" (e.g. "passing.passingYards"), as display strings */
  stats: Record<string, string>;
}

const inflight = new Map<string, Promise<IndexedPlayer[]>>();
const rosterMemo = new Map<string, Promise<Map<string, SeasonPlayer[]>>>();
/** Full statistics are large, so only the most recent few seasons stay in memory. */
const statsMemo = new Map<string, Promise<IndexedPlayer[]>>();
const STATS_IN_MEMORY = 2;

type RosterRow = [id: string, name: string, position: string, headshot: string, teamIds: string[]];
/** Players the source itself fails to provide, per season. */
const gaps = new Map<string, number>();
export const seasonGap = (league: string, year: number) => gaps.get(`${league}:${year}`) ?? 0;

interface SavedRoster { rows: RosterRow[]; missing: number }
interface SavedStats { missing: number; roster: RosterRow[]; cols: string[]; rows: (string | 0)[][] }

/** Download a whole season. Rejects if any request fails or more than 1% of players are unavailable. */
function downloadSeason(sport: SportKind, league: string, year: number): Promise<IndexedPlayer[]> {
  const key = `${league}:${year}`;
  let p = inflight.get(key);
  if (!p) {
    p = (async () => {
      const url = (limit: number, page: number) =>
        `${WEB}/${sportPath(sport)}/${league}/statistics/byathlete?isqualified=false&limit=${limit}&season=${year}&seasontype=2&page=${page}`;
      const players: IndexedPlayer[] = [];
      let rows = 0;
      let total = 0;
      // Pages are ~14 MB of JSON: extract what's needed and let each one go.
      const read = async (limit: number, page: number): Promise<{ pages: number; count: number } | undefined> => {
        const d: any = await getJson(url(limit, page));
        if (!Array.isArray(d?.athletes)) return undefined; // the feed answered, but with no rows
        rows += d.athletes.length;
        const catNames = new Map<string, string[]>((d.categories ?? []).map((c: any) => [c.name, c.names ?? []]));
        for (const x of d.athletes) {
          const a = x.athlete;
          if (!a?.id) continue;
          const teamIds: string[] = a.teams?.length ? a.teams.map((t: any) => String(t.id)) : a.teamId ? [String(a.teamId)] : [];
          const stats: Record<string, string> = {};
          for (const c of x.categories ?? []) {
            const names = catNames.get(c.name) ?? c.names ?? [];
            (c.totals ?? []).forEach((v: string, i: number) => names[i] && (stats[`${c.name}.${names[i]}`] = v));
          }
          addDerived(stats, league);
          players.push({ id: String(a.id), name: a.displayName, position: a.position?.abbreviation, headshot: a.headshot?.href, teamIds, stats });
        }
        return { pages: d.pagination?.pages ?? 1, count: d.pagination?.count ?? d.athletes.length };
      };
      // One bad record makes the feed return a whole page empty (e.g. NFL 2004 and
      // 2005). Narrow it down with smaller pages so only that record is lost.
      const readRange = async (limit: number, page: number): Promise<void> => {
        if (await read(limit, page)) return;
        if (limit === 1) return;
        const size = limit / 10;
        const first = (page - 1) * 10 + 1;
        const subs = Array.from({ length: 10 }, (_, i) => first + i).filter((p) => (p - 1) * size < total);
        await poolStrict(subs, 2, (p) => readRange(size, p));
      };
      const head = await read(1000, 1);
      if (!head) throw new Error(`No data for ${year}`);
      total = head.count;
      await poolStrict(Array.from({ length: Math.max(0, head.pages - 1) }, (_, i) => i + 2), 2, (pg) => readRange(1000, pg));
      const missing = Math.max(0, total - rows);
      if (missing > total * 0.01) throw new Error(`Season ${year} is incomplete (${missing} of ${total} players missing)`);
      gaps.set(key, missing);
      if (isFinished(sport, year) && players.length) await persist(key, players, missing);
      return players;
    })().finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

const toRow = (p: IndexedPlayer): RosterRow => [p.id, p.name, p.position ?? '', p.headshot ?? '', p.teamIds];
const fromRow = ([id, name, position, headshot]: RosterRow): SeasonPlayer => ({ id, name, position: position || undefined, headshot: headshot || undefined });

async function persist(key: string, players: IndexedPlayer[], missing: number) {
  const roster = players.map(toRow);
  const cols = [...new Set(players.flatMap((p) => Object.keys(p.stats)))];
  const stats: SavedStats = { missing, roster, cols, rows: players.map((p) => cols.map((c) => p.stats[c] ?? 0)) };
  await saveSeason(`stats:${key}`, stats);
  const saved: SavedRoster = { rows: roster, missing };
  await saveSeason(`roster:${key}`, saved);
}

function groupByTeam(rows: RosterRow[]) {
  const byTeam = new Map<string, SeasonPlayer[]>();
  const seen = new Set<string>();
  for (const r of rows) {
    const player = fromRow(r);
    for (const t of r[4]) {
      if (seen.has(`${t}:${player.id}`)) continue;
      seen.add(`${t}:${player.id}`);
      byTeam.set(t, [...(byTeam.get(t) ?? []), player]);
    }
  }
  return byTeam;
}

function remember<T>(map: Map<string, Promise<T>>, key: string, make: () => Promise<T>, max = Infinity): Promise<T> {
  let p = map.get(key);
  if (p) map.delete(key); // re-insert as most recent
  else {
    p = make();
    p.catch(() => map.delete(key));
  }
  map.set(key, p);
  while (map.size > max) map.delete(map.keys().next().value!);
  return p;
}

/** Every team's roster for a season: team id → players. */
export function seasonRosters(sport: SportKind, league: string, year: number): Promise<Map<string, SeasonPlayer[]>> {
  const key = `${league}:${year}`;
  return remember(rosterMemo, key, async () => {
    const saved = isFinished(sport, year) ? await loadSeason<SavedRoster>(`roster:${key}`) : undefined;
    if (saved) gaps.set(key, saved.missing);
    return groupByTeam(saved?.rows ?? (await downloadSeason(sport, league, year)).map(toRow));
  });
}

/** Every player's season statistics. */
export function seasonStats(sport: SportKind, league: string, year: number): Promise<IndexedPlayer[]> {
  const key = `${league}:${year}`;
  return remember(statsMemo, key, async () => {
    const saved = isFinished(sport, year) ? await loadSeason<SavedStats>(`stats:${key}`) : undefined;
    if (!saved) return downloadSeason(sport, league, year);
    gaps.set(key, saved.missing);
    return saved.roster.map((r, i) => {
      const stats: Record<string, string> = {};
      saved.rows[i].forEach((v, c) => v !== 0 && (stats[saved.cols[c]] = v));
      return { ...fromRow(r), teamIds: r[4], stats };
    });
  }, STATS_IN_MEMORY);
}

/** Forget in-memory seasons (used after clearing saved data). */
export function forgetSeasons() {
  rosterMemo.clear();
  statsMemo.clear();
}

export interface LeaderDef {
  label: string;
  /** "category.statName" from the season statistics feed */
  stat: string;
  lowerIsBetter?: boolean;
  /** Rate stats: only players with at least this share of the season's maximum of `qualifyStat` */
  qualifyStat?: string;
  qualifyShare?: number;
}

const num = (v?: string) => {
  const n = parseFloat((v ?? '').replace(/,/g, ''));
  return isNaN(n) ? undefined : n;
};

/** Statistical leaders for any past regular season, computed from the season statistics index. */
export async function seasonLeaders(sport: SportKind, league: string, year: number, defs: LeaderDef[], top = 10) {
  const players = await seasonStats(sport, league, year);
  return defs.map((d) => {
    let pool = players.filter((p) => num(p.stats[d.stat]) !== undefined);
    if (d.qualifyStat) {
      const max = Math.max(0, ...players.map((p) => num(p.stats[d.qualifyStat!]) ?? 0));
      const min = max * (d.qualifyShare ?? 0.6);
      pool = pool.filter((p) => (num(p.stats[d.qualifyStat!]) ?? 0) >= min);
    }
    pool.sort((a, b) => (num(a.stats[d.stat])! - num(b.stats[d.stat])!) * (d.lowerIsBetter ? 1 : -1));
    return {
      name: d.label,
      leaders: pool.slice(0, top).map((p, i) => ({ rank: i + 1, athleteId: p.id, name: p.name, headshot: p.headshot, position: p.position, teamId: p.teamIds[0], value: p.stats[d.stat] })),
    };
  }).filter((c) => c.leaders.length);
}

const usesIndex = (sport: SportKind) => sport !== 'soccer';

/** Athlete IDs on a team's roster for a given season. */
export async function fetchRosterIds(sport: SportKind, league: string, year: number, teamId: string): Promise<string[]> {
  if (usesIndex(sport)) return ((await seasonRosters(sport, league, year)).get(teamId) ?? []).map((p) => p.id);
  const d = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/seasons/${year}/teams/${teamId}/athletes?limit=1000`);
  return (d.items ?? []).map((i: any) => refId(i.$ref, 'athletes')).filter(Boolean);
}

const byPosition = (a: SeasonPlayer, b: SeasonPlayer) => (a.position ?? '').localeCompare(b.position ?? '') || a.name.localeCompare(b.name);

export async function fetchSeasonRoster(
  sport: SportKind, league: string, year: number, teamId: string, onProgress?: (d: number, t: number) => void,
): Promise<SeasonPlayer[]> {
  if (usesIndex(sport)) {
    onProgress?.(0, 1);
    const list = (await seasonRosters(sport, league, year)).get(teamId) ?? [];
    onProgress?.(1, 1);
    return [...list].sort(byPosition);
  }
  const key = `soccer-roster:${league}:${year}:${teamId}`;
  const saved = isFinished(sport, year) ? await loadSeason<SeasonPlayer[]>(key) : undefined;
  if (saved) return saved;
  const ids = await fetchRosterIds(sport, league, year, teamId);
  const players = await poolStrict(ids, 12, (id) => fetchSeasonAthlete(sport, league, year, id), onProgress);
  const list = players.filter((p): p is SeasonPlayer => !!p).sort(byPosition);
  if (isFinished(sport, year) && list.length) await saveSeason(key, list);
  return list;
}

async function lookupPlayer(sport: SportKind, ts: { league: string; year: number; teamId: string }, id: string): Promise<SeasonPlayer> {
  if (usesIndex(sport)) {
    const hit = (await seasonRosters(sport, ts.league, ts.year)).get(ts.teamId)?.find((p) => p.id === id);
    if (hit) return hit;
  }
  return fetchSeasonAthlete(sport, ts.league, ts.year, id);
}

/** Current team for each athlete id ("where are they now"). */
export async function whereAreTheyNow(
  sport: SportKind, league: string, ids: string[], onProgress?: (d: number, t: number) => void,
): Promise<Map<string, { team?: string; active: boolean }>> {
  const out = new Map<string, { team?: string; active: boolean }>();
  if (usesIndex(sport)) {
    const y = new Date().getFullYear();
    const none = new Map<string, SeasonPlayer[]>();
    let idx = await seasonRosters(sport, league, y).catch((e) => { if (is404(e)) return none; throw e; });
    if (!idx.size) idx = await seasonRosters(sport, league, y - 1);
    const teamOf = new Map<string, string>();
    const names = new Map<string, string>();
    const teams = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/teams?limit=1000`);
    await poolStrict(teams.items ?? [], 10, async (t: any) => {
      const tm = await cached(t.$ref);
      names.set(String(tm.id), tm.displayName);
    });
    for (const [tid, list] of idx) for (const p of list) teamOf.set(p.id, names.get(tid) ?? tid);
    ids.forEach((id, i) => {
      const team = teamOf.get(id);
      out.set(id, { team, active: !!team });
      onProgress?.(i + 1, ids.length);
    });
    return out;
  }
  await poolStrict(ids, 10, async (id) => {
    const a = await cached(`${CORE}/soccer/athletes/${id}`);
    const ref: string | undefined = (a.team ?? a.defaultTeam)?.$ref;
    let team: string | undefined;
    if (ref) team = (await cached(ref).catch((e) => { if (is404(e)) return undefined; throw e; }))?.displayName;
    out.set(id, { team, active: a.active !== false && !!team });
  }, onProgress);
  return out;
}

// ── Careers ───────────────────────────────────────────────────────────────

export interface TeamSeason {
  key: string; // league:year:team
  league: string;
  year: number;
  teamId: string;
}

export interface Stint {
  team: SeasonTeam;
  from: number;
  to: number;
  seasons: number[];
}

export interface Transfer {
  date: string;
  from?: SeasonTeam;
  to?: SeasonTeam;
  type?: string;
  fee?: string;
}

export interface Career {
  id: string;
  sport: SportKind;
  name: string;
  headshot?: string;
  position?: string;
  teamSeasons: TeamSeason[];
  stints: Stint[];
  teams: Map<string, SeasonTeam>; // keyed league:team
  transfers: Transfer[];
  firstYear?: number;
  lastYear?: number;
}

const tsKey = (league: string, year: number, team: string) => `${league}:${year}:${team}`;
export const teamKey = (league: string, team: string) => `${league}:${team}`;

async function usTeamSeasons(sport: SportKind, league: string, id: string): Promise<TeamSeason[]> {
  const out: TeamSeason[] = [];
  try {
    const d = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/athletes/${id}/statisticslog?limit=200`);
    for (const e of d.entries ?? []) {
      const year = Number(refId(e.season?.$ref, 'seasons'));
      for (const s of e.statistics ?? []) {
        if (s.type !== 'team') continue;
        const t = refId(s.team?.$ref, 'teams');
        if (t && year) out.push({ key: tsKey(league, year, t), league, year, teamId: t });
      }
    }
  } catch (e) {
    if (!is404(e)) throw e; // a failed request is not an empty career
  }
  if (out.length) return out;
  return seasonsViaLeague(sport, league, id);
}

/** Generic: list seasons an athlete appeared in a league, then resolve each season's team. */
async function seasonsViaLeague(sport: SportKind, league: string, id: string): Promise<TeamSeason[]> {
  const d = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/athletes/${id}/seasons?limit=100`);
  const years: number[] = (d.items ?? []).map((i: any) => Number(refId(i.$ref, 'seasons'))).filter(Boolean);
  const res = await poolStrict(years, 8, async (y) => {
    const a = await cached(`${CORE}/${sportPath(sport)}/leagues/${league}/seasons/${y}/athletes/${id}`);
    const t = refId(a.team?.$ref, 'teams');
    return t ? { key: tsKey(league, y, t), league, year: y, teamId: t } : undefined;
  });
  return res.filter((x): x is TeamSeason => !!x);
}

/** Domestic league slugs look like "eng.1", "esp.2", "usa.1". */
const isDomestic = (slug: string) => /^[a-z]{3}\.\d$/.test(slug);

async function soccerTeamSeasons(id: string): Promise<{ ts: TeamSeason[]; transfers: any[] }> {
  const [lg, tx] = await Promise.all([
    cached(`${CORE}/soccer/athletes/${id}/leagues?limit=100`).catch((e) => { if (is404(e)) return { items: [] }; throw e; }),
    cached(`${CORE}/soccer/athletes/${id}/transactions?limit=100`).catch((e) => { rethrowStall(e); return { items: [] }; }),
  ]);
  const slugs: string[] = [...new Set<string>((lg.items ?? []).map((i: any) => refLeague(i.$ref)).filter((s: any) => s && isDomestic(s)))];
  const per = await poolStrict(slugs, 4, (s) => seasonsViaLeague('soccer', s, id));
  return { ts: per.flat().filter((x): x is TeamSeason => !!x), transfers: tx.items ?? [] };
}

export async function fetchCareer(sport: SportKind, league: string, id: string, onStatus?: (s: string) => void): Promise<Career> {
  onStatus?.('Reading career log');
  let teamSeasons: TeamSeason[];
  let rawTransfers: any[] = [];
  if (sport === 'soccer') {
    const r = await soccerTeamSeasons(id);
    teamSeasons = r.ts;
    rawTransfers = r.transfers;
  } else {
    teamSeasons = await usTeamSeasons(sport, league, id);
  }
  // Dedupe & sort
  const uniq = new Map(teamSeasons.map((t) => [t.key, t]));
  teamSeasons = [...uniq.values()].sort((a, b) => a.year - b.year);

  // Basic bio
  let name = '';
  let headshot: string | undefined;
  let position: string | undefined;
  try {
    const a = await cached(`${CORE}/${sportPath(sport)}/${sport === 'soccer' ? '' : `leagues/${league}/`}athletes/${id}`);
    name = a.displayName ?? a.fullName;
    headshot = a.headshot?.href;
    position = a.position?.displayName;
  } catch {
    /* ignore */
  }

  // Group into stints of consecutive seasons with the same club
  onStatus?.('Resolving teams');
  const stintsRaw: { league: string; teamId: string; seasons: number[] }[] = [];
  for (const t of teamSeasons) {
    const last = stintsRaw.find((s) => s.league === t.league && s.teamId === t.teamId && s.seasons[s.seasons.length - 1] >= t.year - 1);
    if (last && !last.seasons.includes(t.year)) last.seasons.push(t.year);
    else if (!last) stintsRaw.push({ league: t.league, teamId: t.teamId, seasons: [t.year] });
  }
  const teams = new Map<string, SeasonTeam>();
  const resolved = await pool(stintsRaw, 6, (s) => fetchSeasonTeam(sport, s.league, s.seasons[s.seasons.length - 1], s.teamId));
  const stints: Stint[] = stintsRaw.map((s, i) => {
    const team = resolved[i] ?? { id: s.teamId, league: s.league, name: `Team ${s.teamId}` };
    teams.set(teamKey(s.league, s.teamId), team);
    return { team, from: s.seasons[0], to: s.seasons[s.seasons.length - 1], seasons: s.seasons };
  });
  stints.sort((a, b) => a.from - b.from || a.to - b.to);

  // Transfers (soccer)
  const transfers: Transfer[] = (
    await pool(rawTransfers, 6, async (t: any) => {
      const resolve = async (ref?: string) => {
        if (!ref) return undefined;
        const lg = refLeague(ref)!;
        const y = Number(refId(ref, 'seasons'));
        const tid = refId(ref, 'teams')!;
        return fetchSeasonTeam('soccer', lg, y, tid).catch(rethrowStall);
      };
      const [from, to] = await Promise.all([resolve(t.from?.$ref), resolve(t.to?.$ref)]);
      const amt = Number(t.amount);
      return {
        date: t.date,
        from,
        to,
        type: t.type,
        fee: amt > 0 ? (amt >= 1e6 ? `€${(amt / 1e6).toFixed(amt >= 1e7 ? 0 : 1)}m` : `€${Math.round(amt / 1e3)}k`) : undefined,
      } as Transfer;
    })
  ).filter((x): x is Transfer => !!x).sort((a, b) => a.date.localeCompare(b.date));

  return {
    id, sport, name, headshot, position, teamSeasons, stints, teams, transfers,
    firstYear: teamSeasons[0]?.year,
    lastYear: teamSeasons[teamSeasons.length - 1]?.year,
  };
}

// ── Teammate graph ────────────────────────────────────────────────────────

export interface Teammate {
  id: string;
  seasons: TeamSeason[];
  teams: Set<string>;
  player?: SeasonPlayer;
}

export interface TeammateGraph {
  mates: Map<string, Teammate>;
  /** Team-seasons whose rosters could not be loaded */
  failed: TeamSeason[];
}

/** Teammate id → shared team-seasons, from one roster lookup per team-season. */
export async function teammateGraph(career: Career, onProgress?: (d: number, t: number) => void): Promise<TeammateGraph> {
  const out = new Map<string, Teammate>();
  let stalled = false;
  // Season indexes are large and slow; keep concurrency low to avoid upstream timeouts.
  const rosters = await pool(career.teamSeasons, usesIndex(career.sport) ? 3 : 8, async (ts) => {
    if (stalled) return undefined;
    try {
      return await fetchRosterIds(career.sport, ts.league, ts.year, ts.teamId);
    } catch (e) {
      // Keep what did load; the rest is reported as failed, with a Retry.
      if (e instanceof StallError) stalled = true;
      return undefined;
    }
  }, onProgress);
  const failed = career.teamSeasons.filter((_, i) => rosters[i] === undefined);
  career.teamSeasons.forEach((ts, i) => {
    for (const id of rosters[i] ?? []) {
      if (id === career.id) continue;
      const m = out.get(id) ?? { id, seasons: [], teams: new Set<string>() };
      m.seasons.push(ts);
      m.teams.add(teamKey(ts.league, ts.teamId));
      out.set(id, m);
    }
  });
  return { mates: out, failed };
}

export async function resolvePlayers(sport: SportKind, mates: Teammate[]): Promise<Teammate[]> {
  await pool(mates, 12, async (m) => {
    const last = m.seasons[m.seasons.length - 1];
    m.player = await lookupPlayer(sport, last, m.id);
  });
  return mates.filter((m) => m.player);
}

export interface Connection {
  together: TeamSeason[];
  sharedTeams: { team: SeasonTeam; aYears: number[]; bYears: number[] }[];
  bridges: { mate: Teammate; withA: TeamSeason[]; withB: TeamSeason[] }[];
  bridgeCount: number;
  failed: TeamSeason[];
}

export async function connectPlayers(a: Career, b: Career, onProgress?: (d: number, t: number) => void): Promise<Connection> {
  const bKeys = new Set(b.teamSeasons.map((t) => t.key));
  const together = a.teamSeasons.filter((t) => bKeys.has(t.key));

  const sharedTeams: Connection['sharedTeams'] = [];
  for (const [k, team] of a.teams) {
    if (!b.teams.has(k)) continue;
    const yrs = (c: Career) => c.teamSeasons.filter((t) => teamKey(t.league, t.teamId) === k).map((t) => t.year);
    sharedTeams.push({ team, aYears: yrs(a), bYears: yrs(b) });
  }

  let done = 0;
  const total = a.teamSeasons.length + b.teamSeasons.length;
  const tick = () => onProgress?.(++done, total);
  const ra = await teammateGraph(a, tick);
  const rb = await teammateGraph(b, tick);
  const ga = ra.mates;
  const gb = rb.mates;
  const bridges: Connection['bridges'] = [];
  for (const [id, ma] of ga) {
    if (id === b.id) continue;
    const mb = gb.get(id);
    if (!mb) continue;
    bridges.push({ mate: { ...ma, seasons: [...ma.seasons, ...mb.seasons], teams: new Set([...ma.teams, ...mb.teams]) }, withA: ma.seasons, withB: mb.seasons });
  }
  bridges.sort((x, y) => y.withA.length + y.withB.length - (x.withA.length + x.withB.length));
  const top = bridges.slice(0, 24);
  await resolvePlayers(a.sport, top.map((t) => t.mate));
  return { together, sharedTeams, bridges: top.filter((t) => t.mate.player), bridgeCount: bridges.length, failed: [...ra.failed, ...rb.failed] };
}

/** Year ranges like "2012–15, 2018". */
export function yearRanges(years: number[], sport: SportKind): string {
  const ys = [...new Set(years)].sort((a, b) => a - b);
  const parts: string[] = [];
  let s = ys[0];
  let p = ys[0];
  for (let i = 1; i <= ys.length; i++) {
    const y = ys[i];
    if (y === p + 1) {
      p = y;
      continue;
    }
    if (s != null) {
      const end = sport === 'soccer' ? p + 1 : p;
      parts.push(s === end ? String(s) : `${s}–${String(end).slice(s.toString().slice(0, 2) === String(end).slice(0, 2) ? 2 : 0)}`);
    }
    s = y;
    p = y;
  }
  return parts.join(', ');
}
