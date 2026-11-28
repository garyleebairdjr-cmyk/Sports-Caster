/**
 * Remote configuration.
 *
 * All scores and statistics are always fetched live, so new games, seasons and
 * stat columns appear without an app update. What is *configured* (which leagues
 * exist, featured leagues, leader categories, the Olympic Games list, and an
 * optional announcement) is also downloadable: at startup the app fetches
 * `remote/config.json` from the GitHub repository, validates it, caches it, and
 * merges it over the built-in defaults. A missing or invalid file is ignored.
 *
 * The file contains data only, never code.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getJson } from '../api/http';
import { GAMES, type OlympicGames } from '../api/olympics';
import type { LeaderDef } from '../api/history';
import { FEATURED_LEAGUES, LEAGUES, type League, type SportKind } from './leagues';
import { LEADER_DEFS } from './leaders';

export const REPO = 'garyleebairdjr-cmyk/Sports-Caster';
export const REMOTE_CONFIG_URL = `https://raw.githubusercontent.com/${REPO}/main/remote/config.json`;
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
export const APP_VERSION: string = __APP_VERSION__;

const SCHEMA = 1;
const CACHE_KEY = 'sc.remoteConfig';
const SPORTS: SportKind[] = ['soccer', 'baseball', 'football'];

export interface RemoteConfig {
  schema: number;
  updated?: string;
  /** Leagues to add, or replace when the key already exists */
  leagues?: Partial<League>[];
  /** League keys to hide */
  removeLeagues?: string[];
  featured?: string[];
  /** Leader categories per sport; replaces the defaults for that sport */
  leaders?: Partial<Record<SportKind, LeaderDef[]>>;
  /** Olympic Games to add or update (matched by year + season) */
  olympics?: Partial<OlympicGames>[];
  announcement?: { id: string; text: string; url?: string };
}

// ── Validation ────────────────────────────────────────────────────────────

const slug = (v: unknown) => typeof v === 'string' && /^[a-z0-9][a-z0-9._-]{0,40}$/i.test(v);
const text = (v: unknown, max = 120) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const httpsUrl = (v: unknown) => typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v) && v.length < 500;
const STAT = /^[a-z][a-z0-9]*\.[A-Za-z0-9_]+$/;

function validLeague(l: Partial<League>): l is League {
  return (
    slug(l.key) && text(l.name) && text(l.short, 40) && SPORTS.includes(l.sport as SportKind) &&
    slug(l.espnSport) && slug(l.espnLeague) && httpsUrl(l.logo) && text(l.region ?? 'International', 40) &&
    (l.scoreboardParams === undefined || (typeof l.scoreboardParams === 'object' && Object.entries(l.scoreboardParams).every(([k, v]) => slug(k) && slug(v))))
  );
}

function validLeader(d: Partial<LeaderDef>): d is LeaderDef {
  return (
    text(d.label, 40) && typeof d.stat === 'string' && STAT.test(d.stat) &&
    (d.qualifyStat === undefined || STAT.test(d.qualifyStat)) &&
    (d.qualifyShare === undefined || (typeof d.qualifyShare === 'number' && d.qualifyShare >= 0 && d.qualifyShare <= 1))
  );
}

function validGames(g: Partial<OlympicGames>): g is OlympicGames {
  return (
    typeof g.year === 'number' && g.year >= 1896 && g.year <= 2100 && (g.season === 'summer' || g.season === 'winter') &&
    text(g.city, 60) && text(g.country, 60) && typeof g.iso === 'string' && /^[a-z]{2}(-[a-z]{2,3})?$/.test(g.iso)
  );
}

/** Returns a sanitised copy, dropping anything invalid. */
export function sanitize(raw: unknown): RemoteConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as RemoteConfig;
  if (r.schema !== SCHEMA) return undefined;
  const out: RemoteConfig = { schema: SCHEMA, updated: typeof r.updated === 'string' ? r.updated.slice(0, 40) : undefined };
  if (Array.isArray(r.leagues)) out.leagues = r.leagues.filter(validLeague).slice(0, 200);
  if (Array.isArray(r.removeLeagues)) out.removeLeagues = r.removeLeagues.filter(slug);
  if (Array.isArray(r.featured)) out.featured = r.featured.filter(slug).slice(0, 20);
  if (r.leaders && typeof r.leaders === 'object') {
    out.leaders = {};
    for (const s of SPORTS) {
      const list = r.leaders[s];
      if (Array.isArray(list)) out.leaders[s] = list.filter(validLeader).slice(0, 40);
    }
  }
  if (Array.isArray(r.olympics)) out.olympics = r.olympics.filter(validGames);
  if (r.announcement && text(r.announcement.id, 60) && text(r.announcement.text, 280) && (r.announcement.url === undefined || httpsUrl(r.announcement.url))) {
    out.announcement = { id: r.announcement.id, text: r.announcement.text, url: r.announcement.url };
  }
  return out;
}

// ── Applying ──────────────────────────────────────────────────────────────

const DEFAULTS = {
  leagues: LEAGUES.map((l) => ({ ...l })),
  featured: [...FEATURED_LEAGUES],
  leaders: Object.fromEntries(SPORTS.map((s) => [s, [...LEADER_DEFS[s]]])) as Record<SportKind, LeaderDef[]>,
  games: GAMES.map((g) => ({ ...g })),
};

/** Merge a config over the built-in defaults (in place, so existing imports see it). */
export function applyConfig(cfg: RemoteConfig | undefined) {
  const leagues = DEFAULTS.leagues.map((l) => ({ ...l }));
  for (const l of cfg?.leagues ?? []) {
    const full = { region: 'International', ...l } as League;
    const i = leagues.findIndex((x) => x.key === full.key);
    if (i >= 0) leagues[i] = { ...leagues[i], ...full };
    else leagues.push(full);
  }
  const hidden = new Set(cfg?.removeLeagues ?? []);
  LEAGUES.splice(0, LEAGUES.length, ...leagues.filter((l) => !hidden.has(l.key)));

  const featured = (cfg?.featured?.length ? cfg.featured : DEFAULTS.featured).filter((k) => LEAGUES.some((l) => l.key === k));
  FEATURED_LEAGUES.splice(0, FEATURED_LEAGUES.length, ...featured);

  for (const s of SPORTS) {
    const list = cfg?.leaders?.[s]?.length ? cfg.leaders[s]! : DEFAULTS.leaders[s];
    LEADER_DEFS[s] = list;
  }

  const games = DEFAULTS.games.map((g) => ({ ...g }));
  for (const g of cfg?.olympics ?? []) {
    const full: OlympicGames = { ...g, slug: `${g.year}-${g.season}` } as OlympicGames;
    const i = games.findIndex((x) => x.slug === full.slug);
    if (i >= 0) games[i] = full;
    else games.push(full);
  }
  games.sort((a, b) => b.year - a.year);
  GAMES.splice(0, GAMES.length, ...games);
}

function readCache(): RemoteConfig | undefined {
  try {
    const v = localStorage.getItem(CACHE_KEY);
    return v ? sanitize(JSON.parse(v)) : undefined;
  } catch {
    return undefined;
  }
}

// Apply the last downloaded config synchronously, before the first render.
let current = readCache();
applyConfig(current);

// ── Update check ──────────────────────────────────────────────────────────

function newer(a: string, b: string) {
  const pa = a.replace(/^v/, '').split('.').map(Number);
  const pb = b.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  }
  return false;
}

// ── React context ─────────────────────────────────────────────────────────

interface Ctx {
  /** Increments whenever a new remote config is applied */
  revision: number;
  config?: RemoteConfig;
  update?: { version: string; url: string };
}

const ConfigCtx = createContext<Ctx>({ revision: 0 });

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Ctx>({ revision: 0, config: current });

  useEffect(() => {
    let cancelled = false;
    getJson(`${REMOTE_CONFIG_URL}?t=${Math.floor(Date.now() / 600_000)}`)
      .then((raw) => {
        const cfg = sanitize(raw);
        if (!cfg || cancelled) return;
        const changed = JSON.stringify(cfg) !== JSON.stringify(current);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(cfg));
        } catch {
          /* storage unavailable */
        }
        if (changed) {
          current = cfg;
          applyConfig(cfg);
          setState((s) => ({ ...s, revision: s.revision + 1, config: cfg }));
        }
      })
      .catch(() => {
        /* offline or file missing: keep defaults / cached config */
      });
    getJson(LATEST_RELEASE_URL)
      .then((r) => {
        if (!cancelled && r?.tag_name && newer(r.tag_name, APP_VERSION)) {
          setState((s) => ({ ...s, update: { version: r.tag_name.replace(/^v/, ''), url: r.html_url } }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return <ConfigCtx.Provider value={state}>{children}</ConfigCtx.Provider>;
}

export const useRemoteConfig = () => useContext(ConfigCtx);
