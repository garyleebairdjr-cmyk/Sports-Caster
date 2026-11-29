import { useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { History, Star } from 'lucide-react';
import { fetchRoster, fetchTeam, fetchTeamSchedule, summarizeSeason, type Game, type RosterPlayer } from '../api/espn';
import { fetchSeasonRoster } from '../api/history';
import { seasonLabel } from '../lib/seasons';
import { SeasonSelect } from './league';
import { getLeague, type League } from '../config/leagues';
import { fmtDate, fmtTime } from '../lib/format';
import { usePrefs } from '../lib/prefs';
import { GameCard } from '../components/GameCard';
import { DataTable, type Column } from '../components/StatTable';
import { Avatar, Empty, ErrorState, Img, Section, Segmented, SkeletonGrid, Spinner, TeamLogo, LeagueLogo } from '../components/ui';

function ScheduleTable({ games, league, teamId }: { games: Game[]; league: League; teamId: string }) {
  const cols: Column<Game>[] = [
    { key: 'date', label: 'Date', align: 'left', render: (g) => fmtDate(g.date) },
    {
      key: 'opp',
      label: 'Opponent',
      align: 'left',
      render: (g) => {
        const us = g.home.team.id === teamId ? g.home : g.away;
        const them = us === g.home ? g.away : g.home;
        return (
          <Link className="team-cell" to={`/league/${league.key}/team/${them.team.id}`}>
            <span className="muted tiny">{us.homeAway === 'home' ? 'vs' : '@'}</span>
            <TeamLogo team={them.team} size={20} /> <span className="truncate">{them.team.name}</span>
          </Link>
        );
      },
    },
    {
      key: 'res',
      label: 'Result',
      align: 'left',
      render: (g) => {
        const us = g.home.team.id === teamId ? g.home : g.away;
        const them = us === g.home ? g.away : g.home;
        if (g.state === 'pre') return <span className="muted">{fmtTime(g.date)}</span>;
        const tie = g.state === 'post' && !us.winner && !them.winner;
        const res = g.state === 'in' ? 'LIVE' : us.winner ? 'W' : tie ? 'D' : 'L';
        return (
          <Link to={`/league/${league.key}/game/${g.id}`} className="row gap-sm">
            <span className={`result r-${res}`}>{res}</span>
            <span className="tabular">
              {us.score}–{them.score}
            </span>
          </Link>
        );
      },
    },
    { key: 'venue', label: 'Venue', align: 'left', className: 'hide-sm', render: (g) => <span className="muted truncate">{g.venue ?? ''}</span> },
  ];
  return (
    <div className="card flush">
      <DataTable columns={cols} rows={games} rowKey={(g) => g.id} />
    </div>
  );
}

function RosterView({ players, league }: { players: RosterPlayer[]; league: League }) {
  const groups = useMemo(() => {
    const m = new Map<string, RosterPlayer[]>();
    for (const p of players) m.set(p.group, [...(m.get(p.group) ?? []), p]);
    return [...m.entries()];
  }, [players]);
  return (
    <>
      {groups.map(([g, list]) => (
        <Section key={g} title={g}>
          <div className="grid-players">
            {list.map((p) => (
              <Link key={p.id} to={`/league/${league.key}/player/${p.id}`} className="card player-tile">
                <Avatar src={p.headshot} name={p.name} size={52} />
                <div className="pt-body">
                  <strong className="truncate">{p.name}</strong>
                  <span className="muted small">
                    {p.jersey ? `#${p.jersey} · ` : ''}
                    {p.positionName ?? p.position}
                  </span>
                  <span className="muted tiny row gap-sm">
                    {p.flag && <Img src={p.flag} size={14} className="flag-sm" />}
                    {[p.age ? `Age ${p.age}` : '', p.height, p.college ?? p.nationality].filter(Boolean).join(' · ')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Section>
      ))}
    </>
  );
}

export function TeamPage() {
  const { lg, id } = useParams();
  const league = getLeague(lg);
  const [tab, setTab] = useState<'overview' | 'schedule' | 'roster'>('overview');
  const [params, setParams] = useSearchParams();
  const season = Number(params.get('season')) || undefined;
  const { isFavorite, toggleFavorite } = usePrefs();
  const team = useQuery({ queryKey: ['team', lg, id], queryFn: () => fetchTeam(league!, id!), enabled: !!league });
  const sched = useQuery({ queryKey: ['schedule', lg, id, season ?? 'current'], queryFn: () => fetchTeamSchedule(league!, id!, season), enabled: !!league });
  const roster = useQuery({
    queryKey: ['roster', lg, id, season ?? 'current'],
    queryFn: async () => {
      if (!season) return fetchRoster(league!, id!);
      const list = await fetchSeasonRoster(league!.sport, league!.espnLeague, season, id!);
      const players: RosterPlayer[] = list.map((p) => ({ id: p.id, name: p.name, position: p.position, jersey: p.jersey, headshot: p.headshot, group: p.position || 'Players' }));
      return { players, coach: undefined as string | undefined };
    },
    enabled: !!league && tab === 'roster',
  });
  if (!league) return <Navigate to="/" replace />;
  if (team.isLoading) return <Spinner label="Loading team" />;
  if (team.isLoadingError) return <ErrorState error={team.error} onRetry={() => team.refetch()} />;
  const t = team.data!;
  const fav = isFavorite(league.key, t.team.id);
  const games = sched.data ?? [];
  const summary = season ? summarizeSeason(games, t.team.id, league.sport) : undefined;
  const recent = games.filter((g) => g.state === 'post').slice(season ? -8 : -5).reverse();
  const upcoming = games.filter((g) => g.state !== 'post').slice(0, 4);
  const form = games.filter((g) => g.state === 'post').slice(-5).map((g) => {
    const us = g.home.team.id === t.team.id ? g.home : g.away;
    const them = us === g.home ? g.away : g.home;
    return us.winner ? 'W' : them.winner ? 'L' : 'D';
  });

  return (
    <div className="page">
      <div className="team-hero" style={{ '--team': t.team.color ?? 'var(--accent)', '--team2': t.team.altColor ?? 'var(--accent-2)' } as React.CSSProperties}>
        <TeamLogo team={t.team} size={110} className="hero-logo" />
        <div className="hero-text">
          <Link to={`/league/${league.key}`} className="eyebrow row gap-sm">
            <LeagueLogo league={league} size={16} /> {league.short}
          </Link>
          <h1>{t.team.name}</h1>
          <div className="hero-meta">
            {season ? (
              <>
                {summary && <span className="big-record">{summary.record}</span>}
                <span>{seasonLabel(league.sport, season)} season</span>
              </>
            ) : (
              <>
                {t.records[0] && <span className="big-record">{t.records[0].summary}</span>}
                {t.standingSummary && <span>{t.standingSummary}</span>}
              </>
            )}
            {form.length > 0 && (
              <span className="form">
                {form.map((r, i) => (
                  <i key={i} className={`result r-${r}`}>
                    {r}
                  </i>
                ))}
              </span>
            )}
          </div>
        </div>
        <div className="hero-actions">
          <button
            className={`btn ${fav ? 'on' : ''}`}
            onClick={() => toggleFavorite({ league: league.key, id: t.team.id, name: t.team.name, logo: t.team.logo })}
            aria-pressed={fav}
          >
            <Star size={15} fill={fav ? 'currentColor' : 'none'} /> {fav ? 'Following' : 'Follow'}
          </button>
          <Link className="btn ghost" to={`/explore/roster?sport=${league.sport}&league=${league.espnLeague}&team=${t.team.id}`}>
            <History size={15} /> Past rosters
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'schedule', label: season ? 'Results' : 'Schedule' },
            { value: 'roster', label: 'Roster' },
          ]}
        />
        <SeasonSelect sport={league.sport} value={season} onChange={(y) => setParams(y ? { season: String(y) } : {}, { replace: true })} />
      </div>

      {tab === 'overview' && (
        <>
          {season && summary && (
            <Section title={`${seasonLabel(league.sport, season)} at a glance`}>
              <div className="kpis">
                {summary.stats.map((r) => (
                  <div className="kpi card" key={r.label}>
                    <span className="kpi-v">{r.value}</span>
                    <span className="kpi-l">{r.label}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
          {season && !sched.isLoading && !summary && <Empty title={`No completed games found for ${seasonLabel(league.sport, season)}`} />}
          {!season && (t.records.length > 1 || t.recordStats.length > 0) && (
            <Section title="Season at a glance">
              <div className="kpis">
                {t.records.map((r) => (
                  <div className="kpi card" key={r.label}>
                    <span className="kpi-v">{r.summary}</span>
                    <span className="kpi-l">{r.label}</span>
                  </div>
                ))}
                {t.recordStats.map((r) => (
                  <div className="kpi card" key={r.label}>
                    <span className="kpi-v">{r.value}</span>
                    <span className="kpi-l">{r.label}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
          {sched.isLoading ? (
            <SkeletonGrid count={4} />
          ) : (
            <>
              {!season && upcoming.length > 0 && (
                <Section title="Upcoming">
                  <div className="grid-cards">
                    {upcoming.map((g) => (
                      <GameCard key={g.id} game={g} league={league} />
                    ))}
                  </div>
                </Section>
              )}
              {recent.length > 0 && (
                <Section title={season ? 'Final games of the season' : 'Recent results'}>
                  <div className="grid-cards">
                    {recent.map((g) => (
                      <GameCard key={g.id} game={g} league={league} />
                    ))}
                  </div>
                </Section>
              )}
              {!season && !upcoming.length && !recent.length && <Empty title="No games on the schedule" />}
            </>
          )}
        </>
      )}

      {tab === 'schedule' &&
        (sched.isLoading ? <Spinner /> : sched.isLoadingError ? <ErrorState error={sched.error} onRetry={() => sched.refetch()} /> : games.length ? <ScheduleTable games={games} league={league} teamId={t.team.id} /> : <Empty title="No schedule available" />)}

      {tab === 'roster' &&
        (roster.isLoading ? (
          <SkeletonGrid count={12} height={84} />
        ) : roster.isLoadingError ? (
          <ErrorState error={roster.error} onRetry={() => roster.refetch()} />
        ) : (
          <>
            {roster.data?.coach && <div className="muted small" style={{ margin: '4px 0 12px' }}>Head coach: <strong>{roster.data.coach}</strong></div>}
            <RosterView players={roster.data?.players ?? []} league={league} />
          </>
        ))}
    </div>
  );
}
