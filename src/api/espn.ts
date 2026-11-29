/**
 * Thin client over ESPN's public site APIs. Responses are normalised into the
 * small set of shapes the UI needs so pages never touch raw payloads directly.
 */
import type { League } from '../config/leagues';
import { getJson, rethrowStall } from './http';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports';
const SITE_V3 = 'https://site.web.api.espn.com/apis/site/v3/sports';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports';
const COMMON = 'https://site.web.api.espn.com/apis/common/v3/sports';

const base = (l: League) => `${SITE}/${l.espnSport}/${l.espnLeague}`;

// ── Shared models ─────────────────────────────────────────────────────────

export interface TeamRef {
  id: string;
  name: string;
  shortName: string;
  abbreviation: string;
  logo?: string;
  logoDark?: string;
  color?: string;
  altColor?: string;
}

export type GameState = 'pre' | 'in' | 'post';

export interface Competitor {
  team: TeamRef;
  homeAway: 'home' | 'away';
  score?: string;
  winner?: boolean;
  record?: string;
  rank?: number;
  linescores: string[];
  /** Penalty shoot-out score (soccer) */
  shootout?: number;
}

export interface Game {
  id: string;
  date: string;
  name: string;
  state: GameState;
  statusText: string;
  statusDetail: string;
  clock?: string;
  period?: number;
  venue?: string;
  city?: string;
  broadcast?: string;
  note?: string;
  /** Playoff / postseason game */
  postseason?: boolean;
  home: Competitor;
  away: Competitor;
  leaders: { label: string; athlete: string; value: string; headshot?: string; teamId?: string }[];
}

// ── Normalisers ───────────────────────────────────────────────────────────

export function pickLogo(t: any): { logo?: string; logoDark?: string } {
  if (!t) return {};
  if (typeof t.logo === 'string') return { logo: t.logo, logoDark: t.logoDark };
  const logos: any[] = t.logos ?? [];
  const def = logos.find((l) => l.rel?.includes('default')) ?? logos[0];
  const dark = logos.find((l) => l.rel?.includes('dark') && !l.rel?.includes('scoreboard'));
  return { logo: def?.href, logoDark: dark?.href };
}

export function toTeam(t: any): TeamRef {
  const { logo, logoDark } = pickLogo(t);
  return {
    id: String(t?.id ?? ''),
    name: t?.displayName ?? t?.name ?? 'TBD',
    shortName: t?.shortDisplayName ?? t?.name ?? t?.displayName ?? 'TBD',
    abbreviation: t?.abbreviation ?? '',
    logo,
    logoDark,
    color: t?.color ? `#${t.color}` : undefined,
    altColor: t?.alternateColor ? `#${t.alternateColor}` : undefined,
  };
}

function toCompetitor(c: any): Competitor {
  const rec = Array.isArray(c.records) ? c.records.find((r: any) => r.type === 'total' || r.name === 'overall') ?? c.records[0] : undefined;
  const recordArr = Array.isArray(c.record) ? c.record : undefined;
  return {
    team: toTeam(c.team),
    homeAway: c.homeAway,
    score: typeof c.score === 'object' ? c.score?.displayValue : c.score,
    winner: c.winner,
    record: rec?.summary ?? recordArr?.[0]?.displayValue ?? recordArr?.[0]?.summary,
    rank: c.curatedRank?.current && c.curatedRank.current < 99 ? c.curatedRank.current : undefined,
    linescores: (c.linescores ?? []).map((l: any) => String(l.displayValue ?? l.value ?? '')),
    shootout: c.shootoutScore,
  };
}

function toGame(e: any): Game {
  const comp = e.competitions?.[0] ?? {};
  const st = comp.status ?? e.status ?? {};
  const comps: any[] = comp.competitors ?? [];
  const home = comps.find((c) => c.homeAway === 'home') ?? comps[0];
  const away = comps.find((c) => c.homeAway === 'away') ?? comps[1];
  const leaders: Game['leaders'] = [];
  for (const cat of comp.leaders ?? []) {
    const top = cat.leaders?.[0];
    if (!top) continue;
    leaders.push({
      label: cat.shortDisplayName ?? cat.displayName,
      athlete: top.athlete?.shortName ?? top.athlete?.displayName,
      value: top.displayValue,
      headshot: top.athlete?.headshot,
      teamId: top.team?.id,
    });
  }
  for (const side of [home, away]) {
    for (const cat of side?.leaders ?? []) {
      const top = cat.leaders?.[0];
      if (!top) continue;
      leaders.push({
        label: cat.abbreviation ?? cat.shortDisplayName ?? cat.displayName,
        athlete: top.athlete?.shortName ?? top.athlete?.displayName,
        value: top.displayValue,
        headshot: top.athlete?.headshot,
        teamId: side.team?.id,
      });
    }
  }
  return {
    id: String(e.id),
    date: e.date ?? comp.date,
    name: e.name,
    state: st.type?.state ?? 'pre',
    statusText: st.type?.shortDetail ?? st.type?.description ?? '',
    statusDetail: st.type?.detail ?? '',
    clock: st.displayClock,
    period: st.period,
    venue: comp.venue?.fullName,
    city: [comp.venue?.address?.city, comp.venue?.address?.state ?? comp.venue?.address?.country].filter(Boolean).join(', '),
    broadcast: comp.broadcasts?.flatMap((b: any) => b.names ?? []).join(', ') || comp.broadcast,
    note: comp.notes?.[0]?.headline ?? comp.series?.summary,
    home: toCompetitor(home ?? {}),
    away: toCompetitor(away ?? {}),
    leaders,
  };
}

// ── Scoreboard ────────────────────────────────────────────────────────────

export interface Scoreboard {
  games: Game[];
  leagueName: string;
  leagueLogo?: string;
  calendar: string[];
  weekLabel?: string;
}

/** Every YYYYMMDD day from `from` to `to` inclusive (at most 31). */
function daysBetween(from: string, to: string): string[] {
  const parse = (s: string) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
  const out: string[] = [];
  for (let d = parse(from); d <= parse(to) && out.length < 31; d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.toISOString().slice(0, 10).replace(/-/g, ''));
  }
  return out;
}

export async function fetchScoreboard(l: League, dates?: string): Promise<Scoreboard> {
  // ESPN no longer accepts a date range ("YYYYMMDD-YYYYMMDD" returns 400), so
  // fetch each day of the range and merge the results.
  const range = dates?.match(/^(\d{8})-(\d{8})$/);
  if (range) {
    const days = await Promise.all(daysBetween(range[1], range[2]).map((day) => fetchScoreboard(l, day)));
    const first = days[0];
    const seen = new Set<string>();
    // ESPN sometimes lists one old game under two IDs on neighbouring days: match on teams + kick-off too.
    const games = days.flatMap((s) => s.games).filter((g) => {
      const keys = [g.id, `${g.date}|${g.away.team.id}|${g.home.team.id}`];
      if (keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    });
    return {
      ...first,
      games: games.sort((a, b) => a.date.localeCompare(b.date)),
      weekLabel: days.find((s) => s.games.length)?.weekLabel ?? first?.weekLabel,
    };
  }
  const q = new URLSearchParams({ ...(l.scoreboardParams ?? {}) });
  if (dates) q.set('dates', dates);
  if (!q.has('limit')) q.set('limit', '200');
  const d = await getJson(`${base(l)}/scoreboard?${q}`);
  const lg = d.leagues?.[0] ?? {};
  const cal: string[] = Array.isArray(lg.calendar) && typeof lg.calendar[0] === 'string' ? lg.calendar : [];
  return {
    games: (d.events ?? []).map(toGame).sort((a: Game, b: Game) => a.date.localeCompare(b.date)),
    leagueName: lg.name ?? l.name,
    leagueLogo: lg.logos?.[0]?.href,
    calendar: cal,
    weekLabel: d.week?.number ? `Week ${d.week.number}` : undefined,
  };
}

// ── Game summary / box score ──────────────────────────────────────────────

export interface StatPair {
  label: string;
  home: string;
  away: string;
}

export interface PlayerStatGroup {
  title: string;
  labels: string[];
  rows: { id: string; name: string; position?: string; jersey?: string; headshot?: string; starter?: boolean; stats: string[] }[];
  totals?: string[];
}

export interface TeamBox {
  team: TeamRef;
  groups: PlayerStatGroup[];
  formation?: string;
}

export interface PlayEvent {
  id: string;
  clock?: string;
  period?: string;
  type: string;
  text: string;
  teamId?: string;
  score?: string;
  scoring?: boolean;
}

export interface GameSummary {
  game: Game;
  periodLabels: string[];
  hasRHE: boolean;
  rhe?: { home: string[]; away: string[] };
  teamStats: StatPair[];
  boxes: TeamBox[];
  events: PlayEvent[];
  venue?: { name?: string; city?: string; image?: string; capacity?: number };
  attendance?: number;
  officials: string[];
  headline?: string;
  articleText?: string;
  standingsNote?: string;
  winProbability?: { homePct: number }[];
}

function periodLabels(sport: string, count: number): string[] {
  if (sport === 'baseball') return Array.from({ length: Math.max(9, count) }, (_, i) => String(i + 1));
  if (sport === 'soccer') {
    const base = ['1H', '2H', 'ET1', 'ET2', 'PEN'];
    return base.slice(0, Math.max(2, count));
  }
  const base = ['1', '2', '3', '4'];
  for (let i = 4; i < count; i++) base.push(i === 4 ? 'OT' : `${i - 3}OT`);
  return base;
}

export async function fetchSummary(l: League, eventId: string): Promise<GameSummary> {
  const d = await getJson(`${base(l)}/summary?event=${eventId}`);
  const hc = d.header?.competitions?.[0] ?? {};
  const fakeEvent = { id: eventId, date: hc.date, name: d.header?.name ?? '', competitions: [{ ...hc, status: hc.status, venue: d.gameInfo?.venue }] };
  const game = toGame(fakeEvent);
  const maxPeriods = Math.max(game.home.linescores.length, game.away.linescores.length);
  const isBaseball = l.sport === 'baseball';

  // Team stats ─ side by side
  const bxTeams: any[] = d.boxscore?.teams ?? [];
  const homeBx = bxTeams.find((t) => t.homeAway === 'home' || String(t.team?.id) === game.home.team.id) ?? bxTeams[1];
  const awayBx = bxTeams.find((t) => t !== homeBx) ?? bxTeams[0];
  const teamStats: StatPair[] = [];
  const flatten = (t: any): { label: string; value: string }[] => {
    const out: { label: string; value: string }[] = [];
    for (const s of t?.statistics ?? []) {
      if (Array.isArray(s.stats)) {
        for (const x of s.stats) out.push({ label: x.displayName ?? x.label ?? x.name, value: x.displayValue });
      } else out.push({ label: s.label ?? s.displayName ?? s.name, value: s.displayValue });
    }
    return out;
  };
  const hs = flatten(homeBx);
  const as = flatten(awayBx);
  const seen = new Set<string>();
  for (const h of hs) {
    if (!h.label || seen.has(h.label)) continue;
    seen.add(h.label);
    const a = as.find((x) => x.label === h.label);
    teamStats.push({ label: h.label, home: formatTeamStat(h.label, h.value), away: formatTeamStat(h.label, a?.value ?? '–') });
  }

  // Player box scores
  const boxes: TeamBox[] = [];
  for (const p of d.boxscore?.players ?? []) {
    boxes.push({
      team: toTeam(p.team),
      groups: (p.statistics ?? []).map((g: any) => ({
        title: titleCase(g.name ?? g.type ?? g.text ?? 'Stats'),
        labels: g.labels ?? [],
        totals: g.totals?.length ? g.totals : undefined,
        rows: (g.athletes ?? [])
          .filter((a: any) => a.stats?.length)
          .map((a: any) => ({
            id: String(a.athlete?.id ?? ''),
            name: a.athlete?.displayName ?? a.athlete?.shortName,
            position: a.athlete?.position?.abbreviation ?? a.position?.abbreviation,
            jersey: a.athlete?.jersey,
            headshot: a.athlete?.headshot?.href,
            starter: a.starter,
            stats: a.stats,
          })),
      })).filter((g: PlayerStatGroup) => g.rows.length),
    });
  }
  // Soccer: player stats live on rosters
  if (!boxes.length && Array.isArray(d.rosters)) {
    for (const r of d.rosters) {
      const players: any[] = r.roster ?? [];
      if (!players.length) continue;
      const keys = ['totalGoals', 'goalAssists', 'totalShots', 'shotsOnTarget', 'foulsCommitted', 'foulsSuffered', 'yellowCards', 'redCards', 'saves'];
      const labels = ['G', 'A', 'SH', 'SOG', 'FC', 'FA', 'YC', 'RC', 'SV'];
      const mkRows = (list: any[]) =>
        list.map((a) => {
          const m = new Map<string, string>((a.stats ?? []).map((s: any) => [s.name, s.displayValue]));
          return {
            id: String(a.athlete?.id ?? ''),
            name: a.athlete?.displayName,
            position: a.position?.abbreviation,
            jersey: a.jersey,
            starter: a.starter,
            stats: keys.map((k) => m.get(k) ?? '0'),
          };
        });
      const starters = players.filter((p) => p.starter);
      const subs = players.filter((p) => !p.starter && (p.subbedIn || (p.stats ?? []).some((s: any) => s.name === 'appearances' && s.value > 0)));
      const bench = players.filter((p) => !p.starter && !subs.includes(p));
      const groups: PlayerStatGroup[] = [{ title: 'Starting XI', labels, rows: mkRows(starters) }];
      if (subs.length) groups.push({ title: 'Substitutes used', labels, rows: mkRows(subs) });
      if (bench.length) groups.push({ title: 'Unused bench', labels, rows: mkRows(bench) });
      boxes.push({ team: toTeam(r.team), groups: groups.filter((g) => g.rows.length), formation: r.formation });
    }
  }
  // Order boxes away, home to match header
  boxes.sort((a) => (a.team.id === game.away.team.id ? -1 : 1));

  // Events
  const events: PlayEvent[] = [];
  if (Array.isArray(d.keyEvents)) {
    for (const k of d.keyEvents) {
      const type = k.type?.text ?? '';
      if (['Kickoff', 'Start 2nd Half', 'End Regular Time'].includes(type) && !k.text) continue;
      events.push({
        id: String(k.id), clock: k.clock?.displayValue, period: k.period?.number ? String(k.period.number) : undefined,
        type, text: k.text ?? type, teamId: k.team?.id ? String(k.team.id) : undefined, scoring: !!k.scoringPlay,
      });
    }
  } else if (Array.isArray(d.scoringPlays)) {
    for (const s of d.scoringPlays) {
      events.push({
        id: String(s.id), clock: s.clock?.displayValue, period: s.period?.number ? String(s.period.number) : undefined,
        type: s.type?.text ?? s.scoringType?.displayName ?? 'Score', text: s.text, teamId: s.team?.id ? String(s.team.id) : undefined,
        score: s.awayScore != null ? `${s.awayScore}-${s.homeScore}` : undefined, scoring: true,
      });
    }
  } else if (Array.isArray(d.plays) && isBaseball) {
    for (const p of d.plays.filter((x: any) => x.scoringPlay)) {
      events.push({
        id: String(p.id), period: p.period?.displayValue, type: 'Run', text: p.text,
        teamId: p.team?.id ? String(p.team.id) : undefined,
        score: p.awayScore != null ? `${p.awayScore}-${p.homeScore}` : undefined, scoring: true,
      });
    }
  }

  let rhe: GameSummary['rhe'];
  if (isBaseball) {
    const pick = (side: 'home' | 'away') => {
      const c = hc.competitors?.find((x: any) => x.homeAway === side);
      const ls: any[] = c?.linescores ?? [];
      const hits = c?.hits ?? ls.reduce((s, x) => s + (x.hits ?? 0), 0);
      const errors = c?.errors ?? ls.reduce((s, x) => s + (x.errors ?? 0), 0);
      return [String(c?.score ?? ''), String(hits), String(errors)];
    };
    rhe = { home: pick('home'), away: pick('away') };
  }

  const wp: any[] = d.winprobability ?? [];
  const venue = d.gameInfo?.venue;
  return {
    game,
    periodLabels: periodLabels(l.sport, maxPeriods),
    hasRHE: isBaseball,
    rhe,
    teamStats,
    boxes,
    events,
    venue: venue ? { name: venue.fullName, city: [venue.address?.city, venue.address?.state ?? venue.address?.country].filter(Boolean).join(', '), image: venue.images?.[0]?.href, capacity: venue.capacity } : undefined,
    attendance: d.gameInfo?.attendance,
    officials: (d.gameInfo?.officials ?? []).map((o: any) => `${o.displayName ?? o.fullName}${o.position?.displayName ? ` (${o.position.displayName})` : ''}`),
    headline: d.article?.headline ?? d.header?.competitions?.[0]?.notes?.[0]?.headline,
    articleText: d.article?.description,
    winProbability: wp.length > 4 ? wp.map((x) => ({ homePct: x.homeWinPercentage })) : undefined,
  };
}

function formatTeamStat(label: string, v: string): string {
  if (!v) return '–';
  if (/%/.test(label) && /^0?\.\d+$/.test(v)) return `${Math.round(parseFloat(v) * 100)}%`;
  if (/possession/i.test(label) && /^\d+(\.\d+)?$/.test(v)) return `${v}%`;
  return v;
}

function titleCase(s: string) {
  return s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, (c) => c.toUpperCase());
}

// ── Standings ─────────────────────────────────────────────────────────────

export interface StandingsTable {
  name: string;
  columns: { key: string; label: string; title: string }[];
  rows: { team: TeamRef; values: Record<string, string>; note?: { color: string; description: string } }[];
}

const STANDING_COLS: Record<string, { key: string; label: string; title: string }[]> = {
  soccer: [
    { key: 'gamesPlayed', label: 'GP', title: 'Games played' },
    { key: 'wins', label: 'W', title: 'Wins' },
    { key: 'ties', label: 'D', title: 'Draws' },
    { key: 'losses', label: 'L', title: 'Losses' },
    { key: 'pointsFor', label: 'GF', title: 'Goals for' },
    { key: 'pointsAgainst', label: 'GA', title: 'Goals against' },
    { key: 'pointDifferential', label: 'GD', title: 'Goal difference' },
    { key: 'points', label: 'PTS', title: 'Points' },
  ],
  football: [
    { key: 'wins', label: 'W', title: 'Wins' },
    { key: 'losses', label: 'L', title: 'Losses' },
    { key: 'ties', label: 'T', title: 'Ties' },
    { key: 'winPercent', label: 'PCT', title: 'Win percentage' },
    { key: 'Home', label: 'HOME', title: 'Home record' },
    { key: 'Road', label: 'AWAY', title: 'Away record' },
    { key: 'vs. Div.', label: 'DIV', title: 'Division record' },
    { key: 'pointsFor', label: 'PF', title: 'Points for' },
    { key: 'pointsAgainst', label: 'PA', title: 'Points against' },
    { key: 'differential', label: 'DIFF', title: 'Point differential' },
    { key: 'streak', label: 'STRK', title: 'Streak' },
  ],
  baseball: [
    { key: 'wins', label: 'W', title: 'Wins' },
    { key: 'losses', label: 'L', title: 'Losses' },
    { key: 'winPercent', label: 'PCT', title: 'Win percentage' },
    { key: 'gamesBehind', label: 'GB', title: 'Games behind' },
    { key: 'Home', label: 'HOME', title: 'Home record' },
    { key: 'Road', label: 'AWAY', title: 'Away record' },
    { key: 'pointsFor', label: 'RS', title: 'Runs scored' },
    { key: 'pointsAgainst', label: 'RA', title: 'Runs allowed' },
    { key: 'differential', label: 'DIFF', title: 'Run differential' },
    { key: 'streak', label: 'STRK', title: 'Streak' },
    { key: 'Last Ten Games', label: 'L10', title: 'Last ten games' },
  ],
};

export async function fetchStandings(l: League, season?: string): Promise<{ tables: StandingsTable[]; seasonName?: string; seasons: { year: string; name: string }[] }> {
  const q = new URLSearchParams();
  if (season) q.set('season', season);
  if (l.sport !== 'soccer') q.set('level', '3');
  const d = await getJson(`${STANDINGS}/${l.espnSport}/${l.espnLeague}/standings?${q}`);
  const cols = STANDING_COLS[l.sport];
  const tables: StandingsTable[] = [];
  const walk = (node: any, prefix: string) => {
    if (node.standings?.entries?.length) {
      tables.push({
        name: node.name ?? prefix,
        columns: cols,
        rows: node.standings.entries.map((e: any) => {
          const values: Record<string, string> = {};
          for (const s of e.stats ?? []) {
            const k = s.name ?? s.type;
            values[k] = s.displayValue ?? s.summary ?? '';
            if (s.displayName && !(s.displayName in values)) values[s.displayName] = s.displayValue ?? s.summary ?? '';
            if (s.shortDisplayName && !(s.shortDisplayName in values)) values[s.shortDisplayName] = s.displayValue ?? s.summary ?? '';
          }
          return { team: toTeam(e.team), values, note: e.note };
        }).sort((a: any, b: any) => {
          const ra = parseFloat(a.values.rank ?? a.values.playoffSeed ?? '');
          const rb = parseFloat(b.values.rank ?? b.values.playoffSeed ?? '');
          if (l.sport === 'soccer' && !isNaN(ra) && !isNaN(rb)) return ra - rb;
          return 0;
        }),
      });
    }
    for (const c of node.children ?? []) walk(c, c.name);
  };
  walk(d, d.name);
  // Non-soccer: sort by win% within each division
  if (l.sport !== 'soccer') {
    for (const t of tables) {
      t.rows.sort((a, b) => parseFloat(b.values.winPercent || '0') - parseFloat(a.values.winPercent || '0') || parseFloat(b.values.wins || '0') - parseFloat(a.values.wins || '0'));
    }
  }
  const seasons = (d.seasons ?? []).slice(0, 15).map((s: any) => ({ year: String(s.year), name: s.displayName ?? String(s.year) }));
  return { tables, seasonName: d.seasons?.find((s: any) => String(s.year) === season)?.displayName ?? d.children?.[0]?.standings?.seasonDisplayName, seasons };
}

// ── Teams ─────────────────────────────────────────────────────────────────

export async function fetchTeams(l: League): Promise<TeamRef[]> {
  const d = await getJson(`${base(l)}/teams?limit=1000`);
  const teams: any[] = d.sports?.[0]?.leagues?.[0]?.teams ?? [];
  return teams.map((t) => toTeam(t.team)).sort((a, b) => a.name.localeCompare(b.name));
}

export interface TeamDetail {
  team: TeamRef;
  location?: string;
  standingSummary?: string;
  records: { label: string; summary: string }[];
  recordStats: { label: string; value: string }[];
  venue?: string;
  nextEvent?: Game;
  groupName?: string;
}

const RECORD_STAT_LABELS: Record<string, string> = {
  gamesPlayed: 'Games played', pointsFor: 'Points for', pointsAgainst: 'Points against', avgPointsFor: 'Avg. points for',
  avgPointsAgainst: 'Avg. points against', differential: 'Differential', pointDifferential: 'Differential', streak: 'Streak',
  winPercent: 'Win %', playoffSeed: 'Playoff seed', points: 'Points', gamesBehind: 'Games behind', rank: 'Rank',
};

export async function fetchTeam(l: League, id: string): Promise<TeamDetail> {
  const d = await getJson(`${base(l)}/teams/${id}`);
  const t = d.team ?? {};
  const items: any[] = t.record?.items ?? [];
  const total = items.find((i) => i.type === 'total') ?? items[0];
  const recordStats = (total?.stats ?? [])
    .filter((s: any) => RECORD_STAT_LABELS[s.name] && (l.sport === 'soccer' || !['points', 'rank'].includes(s.name)) && !(s.name === 'gamesBehind' && l.sport === 'football'))
    .map((s: any) => ({ label: RECORD_STAT_LABELS[s.name], value: fmtNum(s.name, s.value) }));
  const dedup = new Map<string, { label: string; value: string }>();
  for (const r of recordStats) if (!dedup.has(r.label)) dedup.set(r.label, r);
  return {
    team: toTeam(t),
    location: t.location,
    standingSummary: t.standingSummary,
    records: items.map((i) => ({ label: i.description ?? (i.type === 'total' ? 'Overall' : i.type), summary: i.summary })),
    recordStats: [...dedup.values()],
    venue: t.franchise?.venue?.fullName,
    nextEvent: t.nextEvent?.[0] ? toGame(t.nextEvent[0]) : undefined,
    groupName: t.groups?.name,
  };
}

function fmtNum(name: string, v: number): string {
  if (v == null || isNaN(v)) return '–';
  if (name === 'winPercent') return v.toFixed(3).replace(/^0/, '');
  if (name === 'streak') return v > 0 ? `W${v}` : v < 0 ? `L${-v}` : '–';
  if (name === 'differential' || name === 'pointDifferential') return v > 0 ? `+${v}` : String(v);
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

export interface RosterPlayer {
  id: string;
  name: string;
  jersey?: string;
  position?: string;
  positionName?: string;
  age?: number;
  height?: string;
  weight?: string;
  headshot?: string;
  flag?: string;
  nationality?: string;
  college?: string;
  experience?: number;
  group: string;
}

export async function fetchRoster(l: League, id: string): Promise<{ players: RosterPlayer[]; coach?: string }> {
  const d = await getJson(`${base(l)}/teams/${id}/roster`);
  const out: RosterPlayer[] = [];
  const add = (a: any, group: string) =>
    out.push({
      id: String(a.id),
      name: a.displayName ?? a.fullName,
      jersey: a.jersey,
      position: a.position?.abbreviation,
      positionName: a.position?.displayName,
      age: a.age,
      height: a.displayHeight,
      weight: a.displayWeight,
      headshot: a.headshot?.href,
      flag: a.flag?.href,
      nationality: a.citizenship ?? a.birthPlace?.country,
      college: a.college?.name,
      experience: a.experience?.years,
      group,
    });
  for (const a of d.athletes ?? []) {
    if (Array.isArray(a.items)) for (const p of a.items) add(p, titleCase(a.position ?? 'Players'));
    else add(a, soccerGroup(a.position?.displayName));
  }
  const coach = d.coach?.[0] ? `${d.coach[0].firstName} ${d.coach[0].lastName}` : undefined;
  return { players: out, coach };
}

function soccerGroup(pos?: string) {
  if (!pos) return 'Players';
  if (/goal/i.test(pos)) return 'Goalkeepers';
  if (/defen|back/i.test(pos)) return 'Defenders';
  if (/mid/i.test(pos)) return 'Midfielders';
  if (/forw|strik|wing|attack/i.test(pos)) return 'Forwards';
  return 'Players';
}

export async function fetchTeamSchedule(l: League, id: string, season?: number): Promise<Game[]> {
  const q = season ? `?season=${season}` : '';
  const d = await getJson(`${base(l)}/teams/${id}/schedule${q}`);
  const games: Game[] = (d.events ?? []).map(toGame);
  // American football & baseball: add the postseason when viewing a past season.
  if (season && l.sport !== 'soccer') {
    try {
      const post = await getJson(`${base(l)}/teams/${id}/schedule?season=${season}&seasontype=3`);
      for (const g of (post.events ?? []).map(toGame) as Game[]) if (!games.some((x) => x.id === g.id)) games.push({ ...g, postseason: true, note: g.note ?? 'Postseason' });
    } catch (e) {
      rethrowStall(e); // otherwise: no postseason
    }
  }
  return games.sort((a, b) => a.date.localeCompare(b.date));
}

/** Season summary computed from a team's completed games. */
export function summarizeSeason(games: Game[], teamId: string, sport: string) {
  let w = 0, l = 0, t = 0, hw = 0, hl = 0, ht = 0, aw = 0, al = 0, at = 0, pf = 0, pa = 0, played = 0, pw = 0, pl = 0;
  for (const g of games) {
    if (g.state !== 'post') continue;
    if (g.postseason) {
      const us = g.home.team.id === teamId ? g.home : g.away;
      if (us.winner) pw++;
      else pl++;
      continue;
    }
    const us = g.home.team.id === teamId ? g.home : g.away;
    const them = us === g.home ? g.away : g.home;
    const a = parseFloat(us.score ?? ''), b = parseFloat(them.score ?? '');
    if (isNaN(a) || isNaN(b)) continue;
    played++;
    pf += a;
    pa += b;
    const home = us.homeAway === 'home';
    if (us.winner || (!them.winner && a > b)) { w++; home ? hw++ : aw++; }
    else if (them.winner || b > a) { l++; home ? hl++ : al++; }
    else { t++; home ? ht++ : at++; }
  }
  const rec = (W: number, L: number, T: number) => (sport === 'soccer' ? `${W}-${T}-${L}` : T ? `${W}-${L}-${T}` : `${W}-${L}`);
  const pts = sport === 'soccer' ? 'Goals' : sport === 'baseball' ? 'Runs' : 'Points';
  if (!played) return undefined;
  return {
    record: rec(w, l, t),
    stats: [
      { label: 'Overall', value: rec(w, l, t) },
      { label: 'Home', value: rec(hw, hl, ht) },
      { label: 'Away', value: rec(aw, al, at) },
      ...(sport === 'soccer' ? [{ label: 'Points', value: String(w * 3 + t) }] : [{ label: 'Win %', value: (w / played + (t / played) / 2).toFixed(3).replace(/^0/, '') }]),
      { label: `${pts} for`, value: String(pf) },
      { label: `${pts} against`, value: String(pa) },
      { label: 'Differential', value: (pf - pa > 0 ? '+' : '') + (pf - pa) },
      { label: `Avg. ${pts.toLowerCase()} for`, value: (pf / played).toFixed(1) },
      { label: 'Games played', value: String(played) },
      ...(pw + pl ? [{ label: 'Postseason', value: `${pw}-${pl}` }] : []),
    ],
  };
}

// ── Athletes ──────────────────────────────────────────────────────────────

export interface StatTable {
  title: string;
  labels: string[];
  descriptions?: string[];
  rows: { label: string; sublabel?: string; values: string[] }[];
  totals?: string[];
}

export interface AthleteDetail {
  id: string;
  name: string;
  headshot?: string;
  position?: string;
  jersey?: string;
  team?: TeamRef;
  bio: { label: string; value: string }[];
  flag?: string;
  summary: { label: string; value: string }[];
  summaryTitle?: string;
  status?: string;
}

export async function fetchAthlete(l: League, id: string): Promise<AthleteDetail> {
  const d = await getJson(`${COMMON}/${l.espnSport}/${l.espnLeague}/athletes/${id}`);
  const a = d.athlete ?? {};
  const bio: { label: string; value: string }[] = [];
  const push = (label: string, v: any) => v != null && v !== '' && bio.push({ label, value: String(v) });
  push('Position', a.position?.displayName);
  push('Height', a.displayHeight);
  push('Weight', a.displayWeight);
  push('Age', a.age);
  push('Born', a.displayDOB ?? (a.dateOfBirth ? new Date(a.dateOfBirth).toLocaleDateString() : undefined));
  push('Birthplace', a.displayBirthPlace);
  push('Nationality', a.citizenship);
  push('College', a.college?.name);
  push('Draft', a.displayDraft);
  push('Experience', a.displayExperience);
  push('Bats/Throws', a.displayBatsThrows);
  return {
    id,
    name: a.displayName ?? a.fullName ?? 'Player',
    headshot: a.headshot?.href,
    position: a.position?.abbreviation,
    jersey: a.displayJersey ?? (a.jersey ? `#${a.jersey}` : undefined),
    team: a.team ? toTeam(a.team) : undefined,
    flag: a.flag?.href,
    bio,
    summaryTitle: a.statsSummary?.displayName,
    summary: (a.statsSummary?.statistics ?? []).map((s: any) => ({ label: s.shortDisplayName ?? s.abbreviation, value: s.displayValue })),
    status: a.status?.type !== 'active' ? a.status?.name : undefined,
  };
}

/** Season-by-season career tables. Falls back to the overview splits when needed. */
export async function fetchAthleteStats(l: League, id: string, category?: string): Promise<{ tables: StatTable[]; categories: { value: string; label: string }[]; category?: string }> {
  const q = category ? `?category=${category}` : '';
  try {
    const d = await getJson(`${COMMON}/${l.espnSport}/${l.espnLeague}/athletes/${id}/stats${q}`);
    const cf = (d.filters ?? []).find((f: any) => f.name === 'category');
    const teamsBySlug: Record<string, any> = d.teams ?? {};
    const tables: StatTable[] = (d.categories ?? []).map((c: any) => ({
      title: c.displayName,
      labels: c.labels ?? [],
      descriptions: c.displayNames,
      rows: (c.statistics ?? []).map((s: any) => ({
        label: s.season?.displayName ?? '',
        sublabel: teamsBySlug[s.teamSlug]?.abbreviation ?? s.teamSlug,
        values: s.stats ?? [],
      })).reverse(),
      totals: c.totals,
    })).filter((t: StatTable) => t.rows.length);
    if (tables.length) {
      return {
        tables,
        categories: (cf?.options ?? []).map((o: any) => ({ value: o.value, label: o.displayValue })),
        category: cf?.value,
      };
    }
  } catch (e) {
    rethrowStall(e); // otherwise: fall through to overview
  }
  const o = await getJson(`${COMMON}/${l.espnSport}/${l.espnLeague}/athletes/${id}/overview`);
  const st = o.statistics;
  if (!st) return { tables: [], categories: [] };
  return {
    tables: [{
      title: st.displayName ?? 'Statistics',
      labels: st.labels ?? [],
      descriptions: st.displayNames,
      rows: (st.splits ?? []).map((s: any) => ({ label: s.displayName, values: s.stats ?? [] })),
    }],
    categories: [],
  };
}

export interface GameLog extends StatTable {
  seasons: { value: string; label: string }[];
  season?: string;
}

/** A player's game log for a season (defaults to the most recent), with the seasons available. */
export async function fetchAthleteGameLog(l: League, id: string, season?: string): Promise<GameLog | undefined> {
  try {
    const d = await getJson(`${COMMON}/${l.espnSport}/${l.espnLeague}/athletes/${id}/gamelog${season ? `?season=${season}` : ''}`);
    const sf = (d.filters ?? []).find((f: any) => f.name === 'season');
    const seasons = (sf?.options ?? []).map((o: any) => ({ value: String(o.value), label: o.displayValue }));
    const events = d.events ?? {};
    const rows: StatTable['rows'] = [];
    // Regular season first, then postseason; skip preseason.
    const types: any[] = (d.seasonTypes ?? []).filter((t: any) => !/pre/i.test(t.displayName ?? ''));
    types.sort((a, b) => Number(/post/i.test(a.displayName)) - Number(/post/i.test(b.displayName)));
    for (const t of types) {
      for (const c of t.categories ?? []) {
        for (const e of c.events ?? []) {
          const ev = events[e.eventId] ?? {};
          rows.push({
            label: ev.gameDate ? new Date(ev.gameDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '',
            sublabel: `${ev.atVs ?? ''} ${ev.opponent?.abbreviation ?? ''} ${ev.gameResult ?? ''} ${ev.score ?? ''}${/post/i.test(t.displayName) ? ' · Playoffs' : ''}`.trim(),
            values: e.stats ?? [],
          });
        }
      }
    }
    if (!rows.length && !seasons.length) return undefined;
    return { title: 'Game log', labels: d.labels ?? [], descriptions: d.displayNames, rows, seasons, season: sf?.value ? String(sf.value) : season };
  } catch (e) {
    rethrowStall(e);
    return undefined;
  }
}

// ── Leaders ───────────────────────────────────────────────────────────────

export interface LeaderCategory {
  name: string;
  leaders: { rank: number; athleteId: string; name: string; headshot?: string; position?: string; team?: TeamRef; value: string }[];
}

export async function fetchLeaders(l: League, teamsById: Map<string, TeamRef>): Promise<LeaderCategory[]> {
  const d = await getJson(`${SITE_V3}/${l.espnSport}/${l.espnLeague}/leaders`);
  const cats: any[] = d.leaders?.categories ?? [];
  return cats.map((c) => ({
    name: c.displayName,
    leaders: (c.leaders ?? []).slice(0, 10).map((x: any, i: number) => {
      const tid = x.team?.id ?? x.athlete?.team?.id ?? x.teams?.[0]?.id;
      return {
        rank: i + 1,
        athleteId: String(x.athlete?.id ?? ''),
        name: x.athlete?.displayName ?? '',
        headshot: x.athlete?.headshot?.href,
        position: x.athlete?.position?.abbreviation,
        team: tid ? teamsById.get(String(tid)) : undefined,
        value: x.displayValue,
      };
    }),
  }));
}

// ── News ──────────────────────────────────────────────────────────────────

export interface Article {
  id: string;
  headline: string;
  description?: string;
  image?: string;
  published?: string;
  url?: string;
}

export async function fetchNews(l: League, limit = 12): Promise<Article[]> {
  const d = await getJson(`${base(l)}/news?limit=${limit}`);
  return (d.articles ?? []).map((a: any) => ({
    id: String(a.id ?? a.headline),
    headline: a.headline,
    description: a.description,
    image: a.images?.[0]?.url,
    published: a.published,
    url: a.links?.web?.href,
  }));
}
