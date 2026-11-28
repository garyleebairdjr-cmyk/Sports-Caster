/**
 * CSV exports of what's on screen (a game's box score, a day's or week's
 * scores). In the desktop/mobile app the file is written by the native side to
 * the Downloads folder; in a browser it's a normal download.
 */
import type { Game, GameSummary } from '../api/espn';
import type { League } from '../config/leagues';

type Cell = string | number | undefined | null;

/** Quote a CSV cell; neutralise text that spreadsheets would run as a formula. */
function cell(v: Cell): string {
  let s = v == null ? '' : String(v);
  if (/^[=+@\t\r]/.test(s) || /^-[^\d.]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Cell[][]): string {
  // BOM so Excel opens accented names (Brasileirão, Müller) correctly.
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Kick-off date and (where ESPN knows it) time. Old games have a placeholder midnight-Eastern time. */
export function gameWhen(iso: string): { date: string; time?: string; ymd: string } {
  const d = new Date(iso);
  const et = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d);
  const hm = et.filter((p) => p.type === 'hour' || p.type === 'minute').map((p) => Number(p.value));
  const dateOnly = hm[0] === 0 && hm[1] === 0;
  const tz = dateOnly ? 'America/New_York' : undefined;
  const date = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz });
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz }).format(d);
  return {
    date,
    time: dateOnly ? undefined : d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }),
    ymd: parts.replace(/-/g, ''),
  };
}

const isoDay = (ymd: string) => `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;

export function gameCsv(s: GameSummary, league: League): { name: string; csv: string } {
  const g = s.game;
  const when = gameWhen(g.date);
  const matchup = `${g.away.team.name} at ${g.home.team.name}`;
  const rows: Cell[][] = [
    ['Sports Caster export'],
    ['League', league.name],
    ['Game', matchup],
    ['Date', isoDay(when.ymd)],
    ['Time', when.time ?? 'not recorded'],
    ['Status', g.state === 'post' ? 'Final' : g.statusDetail || g.statusText],
    ['Venue', [s.venue?.name ?? g.venue, s.venue?.city].filter(Boolean).join(', ')],
    ['Attendance', s.attendance],
    ['ESPN game ID', g.id],
    [],
    ['Score'],
    ['Team', ...s.periodLabels.slice(0, Math.max(g.away.linescores.length, g.home.linescores.length)), 'Total'],
    ...[g.away, g.home].map((c) => [c.team.name, ...c.linescores, c.score]),
  ];
  if (s.teamStats.length) {
    rows.push([], ['Team stats'], ['Stat', g.away.team.name, g.home.team.name]);
    for (const st of s.teamStats) rows.push([st.label, st.away, st.home]);
  }
  for (const box of s.boxes) {
    for (const grp of box.groups) {
      rows.push([], [`${box.team.name}: ${grp.title}`], ['Player', 'Position', 'Number', ...grp.labels]);
      for (const r of grp.rows) rows.push([r.name, r.position, r.jersey, ...r.stats]);
      if (grp.totals?.length) rows.push(['Totals', '', '', ...grp.totals]);
    }
  }
  if (s.events.length) {
    const names = new Map([g.home, g.away].map((c) => [c.team.id, c.team.name]));
    rows.push([], ['Key events'], ['Period', 'Clock', 'Type', 'Team', 'Description', 'Score']);
    for (const e of s.events) rows.push([e.period, e.clock, e.type, e.teamId ? names.get(e.teamId) : '', e.text, e.score]);
  }
  if (s.officials.length) rows.push([], ['Officials', s.officials.join('; ')]);
  const name = `${league.short} ${isoDay(when.ymd)} ${g.away.team.abbreviation || g.away.team.shortName} at ${g.home.team.abbreviation || g.home.team.shortName}.csv`;
  return { name, csv: toCsv(rows) };
}

export function scoresCsv(games: Game[], league: League, label: string): { name: string; csv: string } {
  const rows: Cell[][] = [['Date', 'Time', 'Status', 'Away', 'Away score', 'Home', 'Home score', 'Venue', 'TV', 'Note', 'ESPN game ID']];
  for (const g of games) {
    const w = gameWhen(g.date);
    rows.push([isoDay(w.ymd), w.time ?? '', g.state === 'post' ? 'Final' : g.statusDetail || g.statusText,
      g.away.team.name, g.away.score, g.home.team.name, g.home.score, g.venue, g.broadcast, g.note, g.id]);
  }
  return { name: `${league.short} scores ${label}.csv`, csv: toCsv(rows) };
}

/** Save a file. Returns the full path in the app, or undefined in a browser (normal download). */
export async function saveFile(name: string, contents: string): Promise<string | undefined> {
  if ('__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke<string>('save_export', { name, contents });
  }
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return undefined;
}

export async function revealFile(path: string) {
  try {
    const { revealItemInDir } = await import('@tauri-apps/plugin-opener');
    await revealItemInDir(path);
  } catch {
    /* not available (browser / mobile) */
  }
}
