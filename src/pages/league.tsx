import { useMemo, useState } from 'react';
import { Link, Navigate, Outlet, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, ExternalLink, Search } from 'lucide-react';
import { fetchLeaders, fetchNews, fetchScoreboard, fetchStandings, fetchTeams, type StandingsTable, type TeamRef } from '../api/espn';
import { getLeague, type League } from '../config/leagues';
import { addDays, dayLabel, parseYmd, timeAgo, weekWindow, ymd } from '../lib/format';
import { scoresCsv } from '../lib/export';
import { currentSeason, seasonLabel, seasonYears } from '../lib/seasons';
import { seasonGap, seasonLeaders } from '../api/history';
import { LEADER_DEFS } from '../config/leaders';
import { openExternal } from '../lib/external';
import { GameCard } from '../components/GameCard';
import { DataTable, type Column } from '../components/StatTable';
import { DownloadButton, Empty, ErrorState, Img, Section, SkeletonGrid, Spinner, Tabs, TeamLogo, LeagueLogo } from '../components/ui';

export function useLeagueCtx() {
  return useOutletContext<{ league: League }>();
}

export function LeagueLayout() {
  const { lg } = useParams();
  const league = getLeague(lg);
  if (!league) return <Navigate to="/" replace />;
  const base = `/league/${league.key}`;
  const tabs = [
    { to: base, label: 'Scores', end: true },
    { to: `${base}/standings`, label: league.sport === 'soccer' ? 'Table' : 'Standings' },
    { to: `${base}/teams`, label: 'Teams' },
    ...(league.hasLeaders ? [{ to: `${base}/leaders`, label: 'Leaders' }] : []),
    { to: `${base}/news`, label: 'News' },
  ];
  return (
    <div className="page">
      <div className="league-head">
        <LeagueLogo league={league} size={56} className="league-logo" />
        <div>
          <div className="eyebrow">{league.region}</div>
          <h1>{league.name}</h1>
        </div>
      </div>
      <Tabs items={tabs} />
      <Outlet context={{ league }} />
    </div>
  );
}

// ── Scores ────────────────────────────────────────────────────────────────

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Earliest year in the Scores year dropdown. ESPN's coverage before ~2000 is patchy. */
const FIRST_YEAR = 1970;

export function LeagueScores() {
  const { league } = useLeagueCtx();
  const [params, setParams] = useSearchParams();
  const today = new Date();
  const date = parseYmd(params.get('d')) ?? today;
  const explicit = params.has('d');
  const [from, to] = league.weekly ? weekWindow(date) : [date, date];
  const datesParam = league.weekly ? (explicit ? `${ymd(from)}-${ymd(to)}` : undefined) : ymd(date);

  const q = useQuery({
    queryKey: ['scoreboard', league.key, datesParam ?? 'current'],
    queryFn: () => fetchScoreboard(league, datesParam),
    refetchInterval: (query) => (query.state.data?.games.some((g) => g.state === 'in') ? 20_000 : 120_000),
  });

  const step = (dir: number) => setParams({ d: ymd(addDays(date, dir * (league.weekly ? 7 : 1))) }, { replace: true });
  // Year/month dropdowns keep the day of the month where possible (31 Jan -> 28/29 Feb).
  const jumpTo = (year: number, month: number) => {
    const day = Math.min(date.getDate(), new Date(year, month + 1, 0).getDate());
    setParams({ d: ymd(new Date(year, month, day)) }, { replace: true });
  };

  // Jump to nearest date with fixtures using the league calendar
  const jump = (dir: 1 | -1) => {
    const cal = (q.data?.calendar ?? []).map((c) => new Date(c)).sort((a, b) => a.getTime() - b.getTime());
    const target = dir > 0 ? cal.find((c) => ymd(c) > ymd(date)) : [...cal].reverse().find((c) => ymd(c) < ymd(date));
    if (target) setParams({ d: ymd(target) }, { replace: true });
  };

  const label = league.weekly
    ? !explicit && q.data?.weekLabel
      ? q.data.weekLabel
      : `${from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${to.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
    : dayLabel(date, today);

  // Group by day for weekly sports
  const groups = useMemo(() => {
    const games = q.data?.games ?? [];
    if (!league.weekly) return [{ key: 'all', label: '', games }];
    const m = new Map<string, typeof games>();
    for (const g of games) {
      const k = new Date(g.date).toDateString();
      m.set(k, [...(m.get(k) ?? []), g]);
    }
    return [...m.entries()].map(([k, games]) => ({ key: k, label: dayLabel(new Date(k), today), games }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, league.weekly]);

  const live = q.data?.games.filter((g) => g.state === 'in').length ?? 0;

  return (
    <>
      <div className="toolbar">
        <div className="date-pager">
          <button className="icon-btn" onClick={() => step(-1)} aria-label="Previous">
            <ChevronLeft size={18} />
          </button>
          <label className="date-label">
            <CalendarDays size={15} />
            <span>{label}</span>
            <input
              type="date"
              value={`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`}
              onChange={(e) => e.target.value && setParams({ d: e.target.value.replace(/-/g, '') }, { replace: true })}
              aria-label="Pick date"
            />
          </label>
          <button className="icon-btn" onClick={() => step(1)} aria-label="Next">
            <ChevronRight size={18} />
          </button>
        </div>
        <select className="select" value={date.getMonth()} onChange={(e) => jumpTo(date.getFullYear(), Number(e.target.value))} aria-label="Month">
          {MONTHS.map((m, i) => (
            <option key={m} value={i}>{m}</option>
          ))}
        </select>
        <select className="select" value={date.getFullYear()} onChange={(e) => jumpTo(Number(e.target.value), date.getMonth())} aria-label="Year">
          {Array.from({ length: today.getFullYear() + 1 - FIRST_YEAR + 1 }, (_, i) => today.getFullYear() + 1 - i).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        {explicit && (
          <button className="btn ghost" onClick={() => setParams({}, { replace: true })}>
            Today
          </button>
        )}
        {live > 0 && <span className="pill pill-in"><span className="live-dot" />{live} live</span>}
        {!!q.data?.games.length && (
          <span style={{ marginLeft: 'auto' }}>
            <DownloadButton
              title="Download these scores as CSV"
              build={() => {
                const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                return scoresCsv(q.data!.games, league, league.weekly ? `${iso(from)} to ${iso(to)}` : iso(date));
              }}
            />
          </span>
        )}
      </div>

      {q.isLoading ? (
        <SkeletonGrid />
      ) : q.isLoadingError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data?.games.length ? (
        <Empty icon={<CalendarDays size={28} className="muted" />} title={`No ${league.sport === 'soccer' ? 'matches' : 'games'} scheduled`}>
          <div className="row gap center" style={{ marginTop: 10 }}>
            {q.data?.calendar.length ? (
              <>
                <button className="btn" onClick={() => jump(-1)}>
                  <ChevronLeft size={15} /> Previous match day
                </button>
                <button className="btn" onClick={() => jump(1)}>
                  Next match day <ChevronRight size={15} />
                </button>
              </>
            ) : (
              'Try another date.'
            )}
          </div>
        </Empty>
      ) : (
        groups.map((g) => (
          <Section key={g.key} title={g.label || undefined}>
            <div className="grid-cards">
              {g.games.map((game) => (
                <GameCard key={game.id} game={game} league={league} />
              ))}
            </div>
          </Section>
        ))
      )}
    </>
  );
}

// ── Standings ─────────────────────────────────────────────────────────────

function StandingsGrid({ table, league }: { table: StandingsTable; league: League }) {
  type Row = StandingsTable['rows'][number];
  const cols: Column<Row>[] = [
    {
      key: 'pos',
      label: '#',
      align: 'center',
      render: (r) => {
        const i = table.rows.indexOf(r);
        return (
          <span className="pos" style={r.note ? { boxShadow: `inset 3px 0 0 ${r.note.color}` } : undefined} title={r.note?.description}>
            {i + 1}
          </span>
        );
      },
    },
    {
      key: 'team',
      label: 'Team',
      align: 'left',
      sticky: true,
      sortValue: (r) => r.team.name,
      render: (r) => (
        <Link to={`/league/${league.key}/team/${r.team.id}`} className="team-cell">
          <TeamLogo team={r.team} size={22} />
          <span className="hide-sm">{r.team.name}</span>
          <span className="show-sm">{r.team.abbreviation || r.team.shortName}</span>
        </Link>
      ),
    },
    ...table.columns.map((c) => ({
      key: c.key,
      label: c.label,
      title: c.title,
      className: c.key === 'points' ? 'strong' : undefined,
      sortValue: (r: Row) => r.values[c.key] ?? '',
      render: (r: Row) => r.values[c.key] || '–',
    })),
  ];
  const notes = [...new Map(table.rows.filter((r) => r.note).map((r) => [r.note!.description, r.note!])).values()];
  return (
    <Section title={table.name}>
      <div className="card flush">
        <DataTable columns={cols} rows={table.rows} rowKey={(r) => r.team.id} />
      </div>
      {notes.length > 0 && (
        <div className="legend">
          {notes.map((n) => (
            <span key={n.description}>
              <i style={{ background: n.color }} /> {n.description}
            </span>
          ))}
        </div>
      )}
    </Section>
  );
}

export function LeagueStandings() {
  const { league } = useLeagueCtx();
  const [season, setSeason] = useState<string>();
  const q = useQuery({ queryKey: ['standings', league.key, season ?? 'current'], queryFn: () => fetchStandings(league, season) });
  return (
    <>
      {q.data?.seasons && q.data.seasons.length > 1 && (
        <div className="toolbar">
          <select className="select" value={season ?? ''} onChange={(e) => setSeason(e.target.value || undefined)} aria-label="Season">
            <option value="">Current season</option>
            {q.data.seasons.map((s) => (
              <option key={s.year} value={s.year}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {q.isLoading ? (
        <Spinner label="Loading standings" />
      ) : q.isLoadingError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data?.tables.length ? (
        <Empty title="Standings aren't available">This competition may be in a knockout phase or off-season.</Empty>
      ) : (
        q.data.tables.map((t) => <StandingsGrid key={t.name} table={t} league={league} />)
      )}
    </>
  );
}

// ── Teams ─────────────────────────────────────────────────────────────────

export function useTeams(league: League) {
  return useQuery({ queryKey: ['teams', league.key], queryFn: () => fetchTeams(league), staleTime: 6 * 3600_000 });
}

export function LeagueTeams() {
  const { league } = useLeagueCtx();
  const q = useTeams(league);
  const [filter, setFilter] = useState('');
  const list = (q.data ?? []).filter((t) => t.name.toLowerCase().includes(filter.toLowerCase()) || t.abbreviation.toLowerCase() === filter.toLowerCase());
  return (
    <>
      <div className="toolbar">
        <label className="search">
          <Search size={15} />
          <input placeholder="Filter teams" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
        {q.data && <span className="muted small">{list.length} teams</span>}
      </div>
      {q.isLoading ? (
        <SkeletonGrid count={12} height={150} />
      ) : q.isLoadingError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <div className="grid-teams">
          {list.map((t) => (
            <Link key={t.id} to={`/league/${league.key}/team/${t.id}`} className="card team-tile" style={{ '--team': t.color ?? 'var(--accent)' } as React.CSSProperties}>
              <TeamLogo team={t} size={64} />
              <strong>{t.name}</strong>
              <span className="muted small">{t.abbreviation}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

// ── Leaders ───────────────────────────────────────────────────────────────

export function SeasonSelect({ sport, value, onChange, floor }: { sport: League['sport']; value?: number; onChange: (y: number | undefined) => void; floor?: number }) {
  const cur = currentSeason(sport);
  return (
    <label className="row gap-sm">
      <span className="muted small">Season</span>
      <select className="select season-select" value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)} aria-label="Season">
        <option value="">Current ({seasonLabel(sport, cur)})</option>
        {seasonYears(sport, floor).filter((y) => y !== cur).map((y) => (
          <option key={y} value={y}>
            {seasonLabel(sport, y)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LeagueLeaders() {
  const { league } = useLeagueCtx();
  const [params, setParams] = useSearchParams();
  const season = Number(params.get('season')) || undefined;
  const teams = useTeams(league);
  const byId = useMemo(() => new Map<string, TeamRef>((teams.data ?? []).map((t) => [t.id, t])), [teams.data]);
  const q = useQuery({
    queryKey: ['leaders', league.key, season ?? 'current', byId.size],
    enabled: !teams.isLoading,
    staleTime: season ? Infinity : 10 * 60_000,
    queryFn: async () => {
      if (!season) return fetchLeaders(league, byId);
      const cats = await seasonLeaders(league.sport, league.espnLeague, season, LEADER_DEFS[league.sport]);
      return cats.map((c) => ({ name: c.name, leaders: c.leaders.map((x) => ({ ...x, team: x.teamId ? byId.get(x.teamId) : undefined })) }));
    },
  });
  return (
    <>
      <div className="toolbar">
        <SeasonSelect sport={league.sport} value={season} onChange={(y) => setParams(y ? { season: String(y) } : {}, { replace: true })} />
        {season && <span className="muted small">Regular season · rate stats require a qualifying number of at-bats, innings or attempts{q.data && seasonGap(league.espnLeague, season) > 0 ? ` · the data source is missing ${seasonGap(league.espnLeague, season)} of this season's players` : ''}</span>}
      </div>
      {q.isLoading || teams.isLoading ? (
        season ? <Spinner label={`Compiling ${seasonLabel(league.sport, season)} leaders`} /> : <SkeletonGrid count={6} height={320} />
      ) : q.isLoadingError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data?.length ? (
        <Empty title="No statistical leaders available for this season" />
      ) : (
        <div className="grid-leaders">
          {q.data.map((c) => (
            <div className="card leader-card" key={c.name}>
              <h3>{c.name}</h3>
              <ol>
                {c.leaders.map((p) => (
                  <li key={p.athleteId + p.rank} className={p.rank === 1 ? 'top' : ''}>
                    <span className="lr-rank">{p.rank}</span>
                    {p.rank === 1 && p.headshot ? <Img src={p.headshot} className="lr-head" /> : <TeamLogo team={p.team} size={22} />}
                    <Link to={`/league/${league.key}/player/${p.athleteId}`} className="lr-name truncate">
                      {p.name}
                      <span className="muted tiny"> {p.position} {p.team?.abbreviation}</span>
                    </Link>
                    <span className="lr-val">{p.value}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// ── News ──────────────────────────────────────────────────────────────────

export function NewsList({ league, limit = 12, compact }: { league: League; limit?: number; compact?: boolean }) {
  const q = useQuery({ queryKey: ['news', league.key, limit], queryFn: () => fetchNews(league, limit), staleTime: 10 * 60_000 });
  if (q.isLoading) return <SkeletonGrid count={compact ? 3 : 6} height={compact ? 80 : 240} />;
  if (q.isLoadingError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <Empty title="No recent headlines" />;
  return (
    <div className={compact ? 'news-list' : 'grid-news'}>
      {q.data.map((a) => (
        <button key={a.id} className="card news-card" onClick={() => a.url && openExternal(a.url)}>
          {a.image && !compact && <Img src={a.image} className="news-img" />}
          <div className="news-body">
            <strong>{a.headline}</strong>
            {!compact && a.description && <p className="muted small">{a.description}</p>}
            <span className="muted tiny row gap-sm">
              {timeAgo(a.published)} <ExternalLink size={11} />
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

export function LeagueNews() {
  const { league } = useLeagueCtx();
  return <NewsList league={league} />;
}
