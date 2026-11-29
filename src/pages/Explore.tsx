import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, GitBranch, History, Lightbulb, Search, Shuffle, Sparkles, Users, X } from 'lucide-react';
import {
  connectPlayers, fetchCareer, forgetSeasons, fetchSeasonRoster, whereAreTheyNow, leagueName, resolvePlayers, searchPlayers, seasonGap, seasonLabel, teamKey,
  teammateGraph, yearRanges, type Career, type PlayerHit, type SeasonPlayer, type Teammate,
} from '../api/history';
import { fetchTeams } from '../api/espn';
import { LEAGUES, SPORT_GROUPS, type SportKind } from '../config/leagues';
import { clearSaved, savedInfo } from '../lib/seasonStore';
import { Avatar, Empty, ErrorState, Img, Section, Spinner, Tabs } from '../components/ui';
import { SPORT_ICON } from '../components/Layout';

// ── Shared bits ───────────────────────────────────────────────────────────

const SPORT_OPTS: { value: SportKind | ''; label: string }[] = [{ value: '', label: 'All sports' }, ...SPORT_GROUPS.map((g) => ({ value: g.sport, label: g.label }))];

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="progress card">
      <div className="row between small">
        <span>{label}</span>
        <span className="muted tabular">
          {done}/{total}
        </span>
      </div>
      <div className="progress-bar">
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const careerUrl = (sport: string, league: string, id: string) => `/explore/player?sport=${sport}&league=${league}&id=${id}`;

export function PlayerSearch({
  onPick, sport: fixedSport, placeholder = 'Search any player — e.g. Tom Brady, Messi, Ohtani', autoFocus,
}: { onPick: (h: PlayerHit) => void; sport?: SportKind; placeholder?: string; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const [sport, setSport] = useState<SportKind | ''>(fixedSport ?? '');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const q = useDebounced(text);
  const res = useQuery({ queryKey: ['search', q, sport], queryFn: () => searchPlayers(q, sport || undefined), enabled: q.trim().length >= 2 });
  const hits = res.data ?? [];
  const pick = (h: PlayerHit) => {
    onPick(h);
    setOpen(false);
    setText('');
  };
  return (
    <div className="psearch">
      <div className="psearch-bar">
        {!fixedSport && (
          <select className="select" value={sport} onChange={(e) => setSport(e.target.value as SportKind | '')} aria-label="Sport">
            {SPORT_OPTS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        <label className="search grow">
          <Search size={16} />
          <input
            autoFocus={autoFocus}
            placeholder={placeholder}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setHi(0);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') setHi((h) => Math.min(h + 1, hits.length - 1));
              else if (e.key === 'ArrowUp') setHi((h) => Math.max(h - 1, 0));
              else if (e.key === 'Enter' && hits[hi]) pick(hits[hi]);
            }}
          />
          {res.isFetching && <span className="spinner sm" />}
        </label>
      </div>
      {open && q.trim().length >= 2 && (
        <div className="psearch-menu card">
          {!res.isFetching && !hits.length && <div className="muted small pad">No players found</div>}
          {hits.slice(0, 12).map((h, i) => (
            <button key={h.id + h.sport} className={`psearch-item ${i === hi ? 'hi' : ''}`} onMouseDown={() => pick(h)} onMouseEnter={() => setHi(i)}>
              <Avatar src={h.headshot} name={h.name} size={34} />
              <span className="grow">
                <strong>{h.name}</strong>
                <span className="muted tiny">
                  {SPORT_ICON[h.sport]} {h.team ?? leagueName(h.league)}
                </span>
              </span>
              <span className="muted tiny">{leagueName(h.league)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Landing ───────────────────────────────────────────────────────────────

export function ExploreLayoutHeader() {
  return (
    <>
      <div className="league-head">
        <span className="hero-icon">
          <Sparkles size={26} />
        </span>
        <div>
          <div className="eyebrow">Explorer</div>
          <h1>Players, careers &amp; connections</h1>
        </div>
      </div>
      <Tabs
        items={[
          { to: '/explore', label: 'Overview', end: true },
          { to: '/explore/player', label: 'Career history' },
          { to: '/explore/roster', label: 'Team by season' },
          { to: '/explore/connect', label: 'Connect players' },
        ]}
      />
    </>
  );
}

const IDEAS: { label: string; to: string; sport: SportKind }[] = [
  { label: 'Did Tom Brady ever share a locker room with Rob Gronkowski outside New England?', to: '/explore/connect?sport=football&aLeague=nfl&a=2330&bLeague=nfl&b=13229', sport: 'football' },
  { label: 'Every club Zlatan Ibrahimović played for, season by season', to: '/explore/player?sport=soccer&league=ita.1&id=11001', sport: 'soccer' },
  { label: 'The 2016 Chicago Cubs roster — and where they went next', to: '/explore/roster?sport=baseball&league=mlb&team=16&season=2016', sport: 'baseball' },
  { label: 'Who links Patrick Mahomes and Aaron Rodgers?', to: '/explore/connect?sport=football&aLeague=nfl&a=3139477&bLeague=nfl&b=8439', sport: 'football' },
];

/** What past-season data is kept on this device, with a way to remove it. */
function SavedSeasons() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['savedSeasons'], queryFn: savedInfo, staleTime: 0 });
  if (!q.data?.entries) return null;
  const mb = q.data.bytes / 1e6;
  return (
    <div className="card row between wrap gap">
      <span className="muted small">Past seasons saved on this device: {mb < 0.1 ? 'under 0.1' : mb.toFixed(1)} MB. They load without downloading again.</span>
      <button
        className="btn ghost sm"
        onClick={async () => {
          await clearSaved();
          forgetSeasons();
          await qc.invalidateQueries({ queryKey: ['savedSeasons'] });
        }}
      >
        Clear saved seasons
      </button>
    </div>
  );
}

export function ExploreHome() {
  const nav = useNavigate();
  return (
    <div className="page">
      <ExploreLayoutHeader />
      <div className="card explore-hero">
        <h2>Find anyone. Trace their path. Discover who connects them.</h2>
        <p className="muted">
          Search a player to see every team they played for and when, browse any team's roster for a past season, or pick two players
          and the explorer works out whether they were teammates, shared a franchise in different eras, or are linked through common teammates.
        </p>
        <PlayerSearch onPick={(h) => nav(careerUrl(h.sport, h.league, h.id))} autoFocus />
      </div>
      <div className="grid-explore">
        <Link to="/explore/player" className="card explore-tile">
          <History size={22} />
          <strong>Career history</strong>
          <span className="muted small">Team-by-team timeline, transfers, most frequent teammates and players who followed them across clubs.</span>
        </Link>
        <Link to="/explore/roster" className="card explore-tile">
          <Users size={22} />
          <strong>Team by season</strong>
          <span className="muted small">Pick sport, league, team and year with guided dropdowns, then see who's on that roster and where they are now.</span>
        </Link>
        <Link to="/explore/connect" className="card explore-tile">
          <GitBranch size={22} />
          <strong>Connect players</strong>
          <span className="muted small">Degrees of separation: direct teammates, shared franchises, or bridge players who played with both.</span>
        </Link>
      </div>
      <Section title={<span className="row gap-sm"><Lightbulb size={18} /> Try one of these</span>}>
        <div className="ideas">
          {IDEAS.map((i) => (
            <Link key={i.to} to={i.to} className="card idea">
              <span>{SPORT_ICON[i.sport]}</span> {i.label} <ArrowRight size={15} className="muted" />
            </Link>
          ))}
        </div>
      </Section>
      <SavedSeasons />
    </div>
  );
}

// ── Career ────────────────────────────────────────────────────────────────

function useCareer(sport?: SportKind, league?: string, id?: string) {
  const [status, setStatus] = useState('');
  const q = useQuery({
    queryKey: ['career', sport, league, id],
    queryFn: () => fetchCareer(sport!, league!, id!, setStatus),
    enabled: !!sport && !!id,
    staleTime: 3600_000,
  });
  return { ...q, status };
}

function CareerTimeline({ c }: { c: Career }) {
  if (!c.stints.length || c.firstYear == null || c.lastYear == null) return null;
  const min = c.firstYear;
  const max = c.lastYear + 1;
  const span = Math.max(1, max - min);
  const lanes: (typeof c.stints)[] = [];
  for (const s of c.stints) {
    const lane = lanes.find((l) => l[l.length - 1].to < s.from);
    if (lane) lane.push(s);
    else lanes.push([s]);
  }
  const ticks: number[] = [];
  const step = span > 16 ? 4 : span > 8 ? 2 : 1;
  for (let y = min; y <= max; y += step) ticks.push(y);
  return (
    <div className="card timeline-chart">
      {lanes.map((lane, i) => (
        <div className="tc-lane" key={i}>
          {lane.map((s) => (
            <div
              key={`${s.team.league}-${s.team.id}-${s.from}`}
              className="tc-bar"
              title={`${s.team.name} · ${yearRanges(s.seasons, c.sport)}`}
              style={{ left: `${((s.from - min) / span) * 100}%`, width: `${((s.to + 1 - s.from) / span) * 100}%`, '--team': s.team.color ?? 'var(--accent)' } as React.CSSProperties}
            >
              <Img src={s.team.logo} size={20} />
              <span className="truncate">{s.team.abbreviation ?? s.team.name}</span>
            </div>
          ))}
        </div>
      ))}
      <div className="tc-axis">
        {ticks.map((t) => (
          <span key={t} style={{ left: `${((t - min) / span) * 100}%` }}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function careerInsights(c: Career): string[] {
  const out: string[] = [];
  const franchises = new Set(c.stints.map((s) => teamKey(s.team.league, s.team.id)));
  const seasons = new Set(c.teamSeasons.map((t) => t.year)).size;
  if (seasons) out.push(`${seasons} season${seasons > 1 ? 's' : ''} across ${franchises.size} team${franchises.size > 1 ? 's' : ''}${c.firstYear ? ` (${c.firstYear}–${c.lastYear})` : ''}.`);
  const longest = [...c.stints].sort((a, b) => b.seasons.length - a.seasons.length)[0];
  if (longest && c.stints.length > 1) out.push(`Longest stint: ${longest.seasons.length} seasons with ${longest.team.name}.`);
  const returns = [...franchises].filter((k) => c.stints.filter((s) => teamKey(s.team.league, s.team.id) === k).length > 1);
  for (const k of returns) out.push(`Returned to ${c.teams.get(k)?.name} for a second spell.`);
  // Soccer leagues number seasons differently, so only compare within one league.
  const multi = c.teamSeasons.reduce<Record<string, number>>((m, t) => {
    const k = c.sport === 'soccer' ? `${t.league}:${t.year}` : String(t.year);
    return { ...m, [k]: (m[k] ?? 0) + 1 };
  }, {});
  const traded = [...new Set(Object.entries(multi).filter(([, n]) => n > 1).map(([k]) => k.split(':').pop()))];
  if (traded.length) out.push(`Changed teams mid-season in ${traded.join(', ')}.`);
  const leagues = new Set(c.stints.map((s) => s.team.league));
  if (leagues.size > 1) out.push(`Played in ${leagues.size} different leagues: ${[...leagues].map(leagueName).join(', ')}.`);
  const fee = c.transfers.filter((t) => t.fee).sort((a, b) => parseFloat(b.fee!.slice(1)) - parseFloat(a.fee!.slice(1)))[0];
  if (fee) out.push(`Biggest recorded transfer: ${fee.fee} from ${fee.from?.name ?? '?'} to ${fee.to?.name ?? '?'} (${new Date(fee.date).getFullYear()}).`);
  return out;
}

function TeammatesPanel({ c }: { c: Career }) {
  const [state, setState] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ top: Teammate[]; followers: Teammate[]; total: number; failed: number } | null>(null);
  const [error, setError] = useState<unknown>();
  const run = async () => {
    setError(undefined);
    try {
      setState({ done: 0, total: c.teamSeasons.length });
      const { mates: g, failed } = await teammateGraph(c, (done, total) => setState({ done, total }));
      const all = [...g.values()];
      const top = all.sort((a, b) => b.seasons.length - a.seasons.length).slice(0, 18);
      const followers = all.filter((m) => m.teams.size >= 2).sort((a, b) => b.teams.size - a.teams.size || b.seasons.length - a.seasons.length).slice(0, 18);
      const uniq = [...new Map([...top, ...followers].map((m) => [m.id, m])).values()];
      await resolvePlayers(c.sport, uniq);
      setResult({ top: top.filter((m) => m.player), followers: followers.filter((m) => m.player), total: g.size, failed: failed.length });
    } catch (e) {
      setError(e);
    } finally {
      setState(null);
    }
  };
  const Mate = ({ m }: { m: Teammate }) => {
    const last = m.seasons[m.seasons.length - 1];
    return (
      <div className="card mate">
        <Avatar src={m.player?.headshot} name={m.player?.name ?? '?'} size={40} />
        <div className="grow">
          <Link to={careerUrl(c.sport, last.league, m.id)}>
            <strong>{m.player?.name}</strong>
          </Link>
          <span className="muted tiny">
            {m.player?.position} · {m.seasons.length} season{m.seasons.length > 1 ? 's' : ''} together
            {m.teams.size > 1 ? ` · ${m.teams.size} teams` : ''}
          </span>
          <span className="tiny">
            {[...m.teams].map((k) => c.teams.get(k)?.abbreviation ?? c.teams.get(k)?.name).join(' → ')}
          </span>
        </div>
        <Link className="icon-btn" title="Connect" to={`/explore/connect?sport=${c.sport}&aLeague=${c.teamSeasons[0]?.league}&a=${c.id}&bLeague=${last.league}&b=${m.id}`}>
          <GitBranch size={16} />
        </Link>
      </div>
    );
  };
  return (
    <Section title={<span className="row gap-sm"><Users size={18} /> Teammate network</span>}>
      {!result && !state && (
        <div className="card row between wrap gap">
          <span className="muted small">
            Scan all {c.teamSeasons.length} team-seasons to find who {c.name.split(' ')[0]} played with most, and who followed them from team to team.
          </span>
          <button className="btn" onClick={run} disabled={!c.teamSeasons.length}>
            <Sparkles size={15} /> Analyze teammates
          </button>
        </div>
      )}
      {state && <Progress done={state.done} total={state.total} label="Reading rosters" />}
      {error ? <ErrorState error={error} onRetry={run} /> : null}
      {result && (
        <>
          <p className="muted small">
            {result.total.toLocaleString()} different teammates across their career.
            {result.failed > 0 && <span className="warn"> {result.failed} season{result.failed > 1 ? 's' : ''} couldn't be loaded — results may be incomplete.</span>}
          </p>
          {result.followers.length > 0 && (
            <>
              <h3 className="sub">Played together on more than one team</h3>
              <div className="grid-mates">
                {result.followers.map((m) => (
                  <Mate key={m.id} m={m} />
                ))}
              </div>
            </>
          )}
          <h3 className="sub">Most seasons together</h3>
          <div className="grid-mates">
            {result.top.map((m) => (
              <Mate key={m.id} m={m} />
            ))}
          </div>
        </>
      )}
    </Section>
  );
}

function CareerView({ sport, league, id }: { sport: SportKind; league: string; id: string }) {
  const c = useCareer(sport, league, id);
  if (c.isLoading) return <Spinner label={c.status || 'Building career'} />;
  if (c.isLoadingError) return <ErrorState error={c.error} onRetry={() => c.refetch()} />;
  const career = c.data!;
  const ourLeague = LEAGUES.find((l) => l.espnLeague === (career.stints[career.stints.length - 1]?.team.league ?? league)) ?? LEAGUES.find((l) => l.espnLeague === league);
  const insights = careerInsights(career);
  return (
    <>
      <div className="card career-head">
        <Avatar src={career.headshot} name={career.name || '?'} size={72} />
        <div className="grow">
          <h2>{career.name}</h2>
          <span className="muted">
            {SPORT_ICON[sport]} {career.position ?? ''}
          </span>
        </div>
        <div className="row gap wrap">
          {ourLeague && (
            <Link className="btn ghost" to={`/league/${ourLeague.key}/player/${id}`}>
              Stats profile
            </Link>
          )}
          <Link className="btn" to={`/explore/connect?sport=${sport}&aLeague=${league}&a=${id}`}>
            <GitBranch size={15} /> Connect with…
          </Link>
        </div>
      </div>

      {!career.stints.length ? (
        <Empty title="No team history recorded for this player">ESPN's historical records may not cover this player's league or era.</Empty>
      ) : (
        <>
          {insights.length > 0 && (
            <div className="insights card">
              <Lightbulb size={18} className="accent" />
              <ul>
                {insights.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          <Section title="Timeline">
            <CareerTimeline c={career} />
          </Section>
          <Section title="Teams by season">
            <div className="card flush">
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th className="left">Team</th>
                      <th className="left">League</th>
                      <th className="left">Seasons</th>
                      <th>Years</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {career.stints.map((s) => (
                      <tr key={`${s.team.league}-${s.team.id}-${s.from}`}>
                        <td className="left">
                          <span className="team-cell">
                            <Img src={s.team.logo} size={24} /> {s.team.name}
                          </span>
                        </td>
                        <td className="left muted">{leagueName(s.team.league)}</td>
                        <td className="left tabular">{yearRanges(s.seasons, sport)}</td>
                        <td>{s.seasons.length}</td>
                        <td>
                          <Link className="btn ghost sm" to={`/explore/roster?sport=${sport}&league=${s.team.league}&team=${s.team.id}&season=${s.to}`}>
                            Roster
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Section>
          {career.transfers.length > 0 && (
            <Section title="Transfers">
              <div className="card timeline">
                {career.transfers.map((t, i) => (
                  <div className="tl-item" key={i}>
                    <span className="tl-clock">{new Date(t.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short' })}</span>
                    <span className="team-cell">
                      <Img src={t.from?.logo} size={20} /> {t.from?.name ?? '—'}
                    </span>
                    <ArrowRight size={14} className="muted" />
                    <span className="team-cell">
                      <Img src={t.to?.logo} size={20} /> {t.to?.name ?? '—'}
                    </span>
                    <span className="tl-score">{t.fee ?? t.type ?? ''}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
          <TeammatesPanel c={career} />
        </>
      )}
    </>
  );
}

export function ExplorePlayer() {
  const [p, setP] = useSearchParams();
  const sport = p.get('sport') as SportKind | null;
  const league = p.get('league') ?? '';
  const id = p.get('id');
  return (
    <div className="page">
      <ExploreLayoutHeader />
      <div className="card">
        <PlayerSearch onPick={(h) => setP({ sport: h.sport, league: h.league, id: h.id })} autoFocus={!id} />
      </div>
      {sport && id ? <CareerView key={`${sport}-${id}`} sport={sport} league={league} id={id} /> : <Empty icon={<History size={28} className="muted" />} title="Search for a player to see their career history" />}
    </div>
  );
}

// ── Team by season ────────────────────────────────────────────────────────

const ROSTER_LEAGUES = LEAGUES.filter((l) => !['worldcup', 'euro'].includes(l.key));

function seasonsFor(sport: SportKind) {
  const now = new Date();
  // Soccer seasons are labelled by starting year; US seasons by calendar year.
  const cur = sport === 'soccer' ? (now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1) : sport === 'baseball' && now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear();
  const floor = sport === 'soccer' ? 2001 : 2000;
  return Array.from({ length: cur - floor + 1 }, (_, i) => cur - i);
}

export function ExploreRoster() {
  const [p, setP] = useSearchParams();
  const sport = (p.get('sport') as SportKind) || 'football';
  const leagueSlug = p.get('league') ?? ROSTER_LEAGUES.find((l) => l.sport === sport)!.espnLeague;
  const league = ROSTER_LEAGUES.find((l) => l.espnLeague === leagueSlug && l.sport === sport) ?? ROSTER_LEAGUES.find((l) => l.sport === sport)!;
  const teamId = p.get('team') ?? '';
  const years = seasonsFor(sport);
  const season = Number(p.get('season')) || years[0];
  const [progress, setProgress] = useState<{ d: number; t: number } | null>(null);
  const [now, setNow] = useState<Map<string, { team?: string; active: boolean }> | null>(null);
  const [nowProgress, setNowProgress] = useState<{ d: number; t: number } | null>(null);
  const [nowError, setNowError] = useState<unknown>();
  const [filter, setFilter] = useState('');

  const teams = useQuery({ queryKey: ['teams', league.key], queryFn: () => fetchTeams(league), staleTime: 6 * 3600_000 });
  const roster = useQuery({
    queryKey: ['seasonRoster', sport, league.espnLeague, season, teamId],
    queryFn: async () => {
      setProgress({ d: 0, t: 0 });
      try {
        return await fetchSeasonRoster(sport, league.espnLeague, season, teamId, (d, t) => setProgress({ d, t }));
      } finally {
        setProgress(null);
      }
    },
    enabled: !!teamId,
    staleTime: Infinity,
  });
  useEffect(() => { setNow(null); setNowError(undefined); }, [teamId, season, league.key]);

  const update = (patch: Record<string, string | undefined>) => {
    const next: Record<string, string> = { sport, league: league.espnLeague, team: teamId, season: String(season) };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete next[k];
      else next[k] = v;
    }
    if (!next.team) delete next.team;
    setP(next, { replace: true });
  };

  const team = teams.data?.find((t) => t.id === teamId);
  const list = (roster.data ?? []).filter((r) => r.name.toLowerCase().includes(filter.toLowerCase()) || (r.position ?? '').toLowerCase() === filter.toLowerCase());
  const byPos = useMemo(() => {
    const m = new Map<string, SeasonPlayer[]>();
    for (const r of list) m.set(r.position ?? '—', [...(m.get(r.position ?? '—') ?? []), r]);
    return [...m.entries()];
  }, [list]);

  const runNow = async () => {
    setNowError(undefined);
    setNowProgress({ d: 0, t: roster.data?.length ?? 0 });
    try {
      setNow(await whereAreTheyNow(sport, league.espnLeague, (roster.data ?? []).map((r) => r.id), (d, t) => setNowProgress({ d, t })));
    } catch (e) {
      setNowError(e);
    } finally {
      setNowProgress(null);
    }
  };
  const stillThere = now && team ? [...now.values()].filter((v) => v.team === team.name).length : 0;
  const active = now ? [...now.values()].filter((v) => v.active).length : 0;

  return (
    <div className="page">
      <ExploreLayoutHeader />
      <div className="card filters">
        <label>
          <span className="muted tiny">Sport</span>
          <select className="select" value={sport} onChange={(e) => {
            const s = e.target.value as SportKind;
            setP({ sport: s, league: ROSTER_LEAGUES.find((l) => l.sport === s)!.espnLeague }, { replace: true });
          }}>
            {SPORT_GROUPS.map((g) => (
              <option key={g.sport} value={g.sport}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="muted tiny">League</span>
          <select className="select" value={league.espnLeague} onChange={(e) => update({ league: e.target.value, team: undefined })}>
            {ROSTER_LEAGUES.filter((l) => l.sport === sport).map((l) => (
              <option key={l.key} value={l.espnLeague}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="muted tiny">Team</span>
          <select className="select" value={teamId} onChange={(e) => update({ team: e.target.value })} disabled={teams.isLoading}>
            <option value="">{teams.isLoading ? 'Loading teams…' : 'Choose a team'}</option>
            {teams.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="muted tiny">Season</span>
          <select className="select" value={season} onChange={(e) => update({ season: e.target.value })}>
            {years.map((y) => (
              <option key={y} value={y}>
                {seasonLabel(sport, y)}
              </option>
            ))}
          </select>
        </label>
        <div className="filter-step">
          <button className="icon-btn" title="Previous season" onClick={() => update({ season: String(season - 1) })}>‹</button>
          <button className="icon-btn" title="Next season" onClick={() => update({ season: String(Math.min(years[0], season + 1)) })}>›</button>
        </div>
      </div>

      {!teamId ? (
        <Empty icon={<Users size={28} className="muted" />} title="Choose a team and season">
          Pick a sport, league, team and season to see that year's roster. Teams that have relocated keep their history under their current name.
        </Empty>
      ) : roster.isLoading ? (
        progress && progress.t ? <Progress done={progress.d} total={progress.t} label={`Loading ${seasonLabel(sport, season)} roster`} /> : <Spinner label="Loading roster" />
      ) : roster.isLoadingError ? (
        <ErrorState error={roster.error} onRetry={() => roster.refetch()} />
      ) : !roster.data?.length ? (
        <Empty title={`No roster found for ${seasonLabel(sport, season)}`}>Historical coverage varies by league. Try a more recent season.</Empty>
      ) : (
        <>
          <div className="toolbar">
            <div className="team-cell">
              <Img src={team?.logo} size={32} />
              <strong>
                {team?.name} · {seasonLabel(sport, season)}
              </strong>
              <span className="muted small">
                {roster.data.length} players
                {seasonGap(league.espnLeague, season) > 0 && ` · the data source is missing ${seasonGap(league.espnLeague, season)} player${seasonGap(league.espnLeague, season) > 1 ? 's' : ''} league-wide this season`}
              </span>
            </div>
            <label className="search">
              <Search size={15} />
              <input placeholder="Filter by name or position" value={filter} onChange={(e) => setFilter(e.target.value)} />
              {filter && <X size={14} onClick={() => setFilter('')} />}
            </label>
            {!now && !nowProgress && (
              <button className="btn" onClick={runNow}>
                <Shuffle size={15} /> Where are they now?
              </button>
            )}
          </div>
          {nowProgress && <Progress done={nowProgress.d} total={nowProgress.t} label="Tracing current teams" />}
          {nowError && !nowProgress ? <ErrorState error={nowError} onRetry={runNow} /> : null}
          {now && (
            <div className="insights card">
              <Lightbulb size={18} className="accent" />
              <ul>
                <li>
                  {active} of {roster.data.length} players from this roster are still active{team ? `; ${stillThere} remain with ${team.name}` : ''}.
                </li>
                {(() => {
                  const counts = new Map<string, number>();
                  for (const v of now.values()) if (v.team && v.team !== team?.name) counts.set(v.team, (counts.get(v.team) ?? 0) + 1);
                  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
                  return top.length ? <li>Most common destinations: {top.map(([t, n]) => `${t} (${n})`).join(', ')}.</li> : null;
                })()}
              </ul>
            </div>
          )}
          {byPos.map(([pos, players]) => (
            <Section key={pos} title={pos}>
              <div className="grid-players">
                {players.map((r) => {
                  const w = now?.get(r.id);
                  return (
                    <Link key={r.id} to={careerUrl(sport, league.espnLeague, r.id)} className="card player-tile">
                      <Avatar src={r.headshot} name={r.name} size={48} />
                      <div className="pt-body">
                        <strong className="truncate">{r.name}</strong>
                        <span className="muted small">
                          {r.jersey ? `#${r.jersey} · ` : ''}
                          {r.position}
                          {r.age ? ` · Age ${r.age}` : ''}
                        </span>
                        {w && <span className={`tiny ${w.team === team?.name ? 'accent' : 'muted'}`}>{w.active ? `Now: ${w.team}` : 'Retired / inactive'}</span>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Section>
          ))}
        </>
      )}
    </div>
  );
}

// ── Connect ───────────────────────────────────────────────────────────────

function Picked({ career, loading, onClear, label }: { career?: Career; loading: boolean; onClear: () => void; label: string }) {
  if (loading) return <div className="card picked"><Spinner label={`Loading ${label}`} /></div>;
  if (!career) return null;
  return (
    <div className="card picked">
      <Avatar src={career.headshot} name={career.name} size={56} />
      <div className="grow">
        <strong>{career.name}</strong>
        <span className="muted tiny">
          {career.stints.map((s) => s.team.abbreviation ?? s.team.name).join(' → ') || 'No team history'}
        </span>
      </div>
      <button className="icon-btn" onClick={onClear} aria-label="Clear">
        <X size={16} />
      </button>
    </div>
  );
}

export function ExploreConnect() {
  const [p, setP] = useSearchParams();
  const sport = (p.get('sport') as SportKind) || undefined;
  const a = p.get('a') ?? undefined;
  const b = p.get('b') ?? undefined;
  const ca = useCareer(sport, p.get('aLeague') ?? '', a);
  const cb = useCareer(sport, p.get('bLeague') ?? '', b);
  const [prog, setProg] = useState<{ d: number; t: number } | null>(null);
  const progRef = useRef(setProg);
  progRef.current = setProg;
  const conn = useQuery({
    queryKey: ['connect', sport, a, b],
    queryFn: async () => {
      try {
        return await connectPlayers(ca.data!, cb.data!, (d, t) => progRef.current({ d, t }));
      } finally {
        progRef.current(null);
      }
    },
    enabled: !!ca.data && !!cb.data,
    staleTime: Infinity,
  });

  const set = (patch: Record<string, string | undefined>) => {
    const next: Record<string, string> = Object.fromEntries([...p.entries()]);
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete next[k];
      else next[k] = v;
    }
    setP(next, { replace: true });
  };

  const A = ca.data;
  const B = cb.data;
  const c = conn.data;
  const verdict = c
    ? c.together.length
      ? { deg: 1, text: `Teammates for ${new Set(c.together.map((t) => t.year)).size} season${c.together.length > 1 ? 's' : ''}` }
      : c.bridges.length
        ? { deg: 2, text: `Two degrees apart — linked through ${c.bridgeCount} shared teammate${c.bridgeCount > 1 ? 's' : ''}` }
        : c.sharedTeams.length
          ? { deg: 3, text: 'Never teammates, but wore the same colours in different eras' }
          : { deg: 0, text: 'No connection within two degrees' }
    : undefined;

  return (
    <div className="page">
      <ExploreLayoutHeader />
      <div className="connect-grid">
        <div>
          <span className="eyebrow">Player A</span>
          {a ? (
            <Picked career={A} loading={ca.isLoading} label="player A" onClear={() => set({ a: undefined, aLeague: undefined })} />
          ) : (
            <div className="card"><PlayerSearch sport={sport} onPick={(h) => set({ sport: h.sport, a: h.id, aLeague: h.league })} /></div>
          )}
        </div>
        <div className="connect-link">
          <GitBranch size={22} />
        </div>
        <div>
          <span className="eyebrow">Player B</span>
          {b ? (
            <Picked career={B} loading={cb.isLoading} label="player B" onClear={() => set({ b: undefined, bLeague: undefined })} />
          ) : (
            <div className="card"><PlayerSearch sport={sport} placeholder={sport ? `Search another ${sport === 'football' ? 'football' : sport} player` : undefined} onPick={(h) => set({ sport: h.sport, b: h.id, bLeague: h.league })} /></div>
          )}
        </div>
      </div>
      {sport && (a || b) && !(a && b) && <p className="muted small">Connections are found within the same sport ({SPORT_ICON[sport]}).</p>}
      {(ca.isLoadingError || cb.isLoadingError) && <ErrorState error={ca.error ?? cb.error} onRetry={() => { if (ca.error) void ca.refetch(); if (cb.error) void cb.refetch(); }} />}
      {conn.isLoading && A && B && (prog ? <Progress done={prog.d} total={prog.t} label="Cross-referencing rosters" /> : <Spinner label="Finding connections" />)}
      {conn.isLoadingError && <ErrorState error={conn.error} onRetry={() => conn.refetch()} />}
      {c && A && B && verdict && (
        <>
          {c.failed.length > 0 && (
            <div className="card small warn">
              {c.failed.length} team-season{c.failed.length > 1 ? 's' : ''} couldn't be loaded from the data provider, so some connections may be missing.
              <button className="btn ghost sm" style={{ marginLeft: 10 }} onClick={() => conn.refetch()}>Retry</button>
            </div>
          )}
          <div className={`card verdict deg-${verdict.deg}`}>
            <span className="deg">{verdict.deg === 1 ? '1°' : verdict.deg === 2 ? '2°' : verdict.deg === 3 ? '≈' : '∅'}</span>
            <div>
              <strong>{verdict.text}</strong>
              <span className="muted small">
                {A.name} · {B.name}
              </span>
            </div>
          </div>
          {c.together.length > 0 && (
            <Section title="Seasons together">
              <div className="chips">
                {c.together.map((t) => {
                  const team = A.teams.get(teamKey(t.league, t.teamId));
                  return (
                    <Link key={t.key} className="chip" to={`/explore/roster?sport=${sport}&league=${t.league}&team=${t.teamId}&season=${t.year}`}>
                      <Img src={team?.logo} size={18} /> {team?.name} {seasonLabel(sport!, t.year)}
                    </Link>
                  );
                })}
              </div>
            </Section>
          )}
          {c.sharedTeams.length > 0 && (
            <Section title="Shared teams">
              <div className="card flush">
                <table className="data">
                  <thead>
                    <tr>
                      <th className="left">Team</th>
                      <th className="left">{A.name}</th>
                      <th className="left">{B.name}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.sharedTeams.map((s) => (
                      <tr key={s.team.id + s.team.league}>
                        <td className="left"><span className="team-cell"><Img src={s.team.logo} size={22} /> {s.team.name}</span></td>
                        <td className="left tabular">{yearRanges(s.aYears, sport!)}</td>
                        <td className="left tabular">{yearRanges(s.bYears, sport!)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}
          {c.bridges.length > 0 && (
            <Section title={`Bridge players${c.bridgeCount > c.bridges.length ? ` (top ${c.bridges.length} of ${c.bridgeCount})` : ''}`}>
              <div className="grid-mates">
                {c.bridges.map((br) => {
                  const fmt = (list: typeof br.withA, who: Career) =>
                    [...new Set(list.map((t) => who.teams.get(teamKey(t.league, t.teamId))?.abbreviation ?? who.teams.get(teamKey(t.league, t.teamId))?.name))].join('/') +
                    ' ' + yearRanges(list.map((t) => t.year), sport!);
                  const last = br.mate.seasons[br.mate.seasons.length - 1];
                  return (
                    <div className="card mate" key={br.mate.id}>
                      <Avatar src={br.mate.player?.headshot} name={br.mate.player?.name ?? '?'} size={40} />
                      <div className="grow">
                        <Link to={careerUrl(sport!, last.league, br.mate.id)}>
                          <strong>{br.mate.player?.name}</strong>
                        </Link>
                        <span className="tiny">
                          with {A.name.split(' ').slice(-1)[0]}: {fmt(br.withA, A)}
                        </span>
                        <span className="tiny">
                          with {B.name.split(' ').slice(-1)[0]}: {fmt(br.withB, B)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}
        </>
      )}
      {!a && !b && (
        <Empty icon={<GitBranch size={28} className="muted" />} title="Pick two players to find how they're connected">
          Direct teammates, teams they both played for, and the teammates they have in common.
        </Empty>
      )}
    </div>
  );
}
