import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { GitBranch, History } from 'lucide-react';
import { fetchAthlete, fetchAthleteGameLog, fetchAthleteStats } from '../api/espn';
import { getLeague } from '../config/leagues';
import { ArrayTable } from '../components/StatTable';
import { Avatar, Empty, ErrorState, Img, Section, Segmented, Spinner, TeamLogo } from '../components/ui';

export function PlayerPage() {
  const { lg, id } = useParams();
  const league = getLeague(lg);
  const [category, setCategory] = useState<string>();
  const [logSeason, setLogSeason] = useState<string>();
  const a = useQuery({ queryKey: ['athlete', lg, id], queryFn: () => fetchAthlete(league!, id!), enabled: !!league });
  const st = useQuery({ queryKey: ['athleteStats', lg, id, category], queryFn: () => fetchAthleteStats(league!, id!, category), enabled: !!league });
  const log = useQuery({ queryKey: ['athleteLog', lg, id, logSeason ?? 'latest'], queryFn: () => fetchAthleteGameLog(league!, id!, logSeason), enabled: !!league, placeholderData: (prev) => prev });
  if (!league) return <Navigate to="/" replace />;
  if (a.isLoading) return <Spinner label="Loading player" />;
  if (a.isLoadingError) return <ErrorState error={a.error} onRetry={() => a.refetch()} />;
  const p = a.data!;
  const careerLink = `/explore/player?sport=${league.sport}&league=${league.espnLeague}&id=${p.id}`;
  return (
    <div className="page">
      <div className="player-hero" style={{ '--team': p.team?.color ?? 'var(--accent)' } as React.CSSProperties}>
        <div className="ph-photo">
          <Avatar src={p.headshot} name={p.name} size={132} />
        </div>
        <div className="hero-text">
          {p.team && (
            <Link to={`/league/${league.key}/team/${p.team.id}`} className="eyebrow row gap-sm">
              <TeamLogo team={p.team} size={18} /> {p.team.name}
            </Link>
          )}
          <h1>
            {p.name} {p.flag && <Img src={p.flag} size={24} className="flag-md" />}
          </h1>
          <div className="hero-meta">
            {p.jersey && <span className="big-record">{p.jersey}</span>}
            {p.position && <span>{p.position}</span>}
            {p.status && <span className="pill">{p.status}</span>}
          </div>
          <div className="row gap wrap" style={{ marginTop: 12 }}>
            <Link to={careerLink} className="btn">
              <History size={15} /> Career history
            </Link>
            <Link to={`/explore/connect?sport=${league.sport}&aLeague=${league.espnLeague}&a=${p.id}`} className="btn ghost">
              <GitBranch size={15} /> Find connections
            </Link>
          </div>
        </div>
        {p.summary.length > 0 && (
          <div className="ph-summary">
            <span className="eyebrow">{p.summaryTitle}</span>
            <div className="ph-stats">
              {p.summary.map((s) => (
                <div key={s.label}>
                  <span className="kpi-v">{s.value}</span>
                  <span className="kpi-l">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {p.bio.length > 0 && (
        <Section title="Bio">
          <div className="card bio-grid">
            {p.bio.map((b) => (
              <div key={b.label}>
                <span className="muted tiny">{b.label}</span>
                <span>{b.value}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {log.data && (log.data.rows.length > 0 || log.data.seasons.length > 0) && (
        <Section
          title="Game log"
          action={
            log.data.seasons.length > 1 ? (
              <label className="row gap-sm">
                <span className="muted small">Season</span>
                <select className="select season-select" value={logSeason ?? log.data.season ?? ''} onChange={(e) => setLogSeason(e.target.value)} aria-label="Game log season">
                  {log.data.seasons.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : undefined
          }
        >
          {log.isFetching && <span className="muted small">Loading…</span>}
          {log.data.rows.length ? (
            <div className="card flush">
              <ArrayTable
                labels={log.data.labels}
                descriptions={log.data.descriptions}
                firstHeader="Game"
                rows={log.data.rows.map((r, i) => ({ key: String(i), first: <span className="player-cell"><span>{r.label}</span><span className="muted tiny">{r.sublabel}</span></span>, values: r.values }))}
              />
            </div>
          ) : (
            <Empty title="No games logged for this season" />
          )}
        </Section>
      )}

      <Section
        title="Career statistics"
        action={
          st.data?.categories && st.data.categories.length > 1 ? (
            <Segmented value={category ?? st.data.category ?? st.data.categories[0].value} onChange={setCategory} options={st.data.categories} />
          ) : undefined
        }
      >
        {st.isLoading ? (
          <Spinner label="Loading statistics" />
        ) : st.isLoadingError ? (
          <ErrorState error={st.error} onRetry={() => st.refetch()} />
        ) : !st.data?.tables.length ? (
          <Empty title="No statistics recorded" />
        ) : (
          st.data.tables.map((t) => (
            <div className="card flush box-group" key={t.title}>
              <div className="box-title">{t.title}</div>
              <ArrayTable
                labels={t.labels}
                descriptions={t.descriptions}
                firstHeader="Season"
                totals={t.totals}
                rows={t.rows.map((r, i) => ({
                  key: `${r.label}-${i}`,
                  firstSort: r.label,
                  first: (
                    <span className="player-cell">
                      <span>{r.label}</span>
                      {r.sublabel && <span className="muted tiny">{r.sublabel.toUpperCase()}</span>}
                    </span>
                  ),
                  values: r.values,
                }))}
              />
            </div>
          ))
        )}
      </Section>
    </div>
  );
}
