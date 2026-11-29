import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Tv, Users } from 'lucide-react';
import { fetchSummary, type GameSummary, type TeamBox } from '../api/espn';
import { getLeague, type League } from '../config/leagues';
import { fmtDateTime, fmtInt } from '../lib/format';
import { ArrayTable } from '../components/StatTable';
import { gameCsv, gameWhen } from '../lib/export';
import { DownloadButton, Empty, ErrorState, Section, Segmented, Spinner, StatusPill, TeamLogo, LeagueLogo } from '../components/ui';

function Scorebug({ s, league }: { s: GameSummary; league: League }) {
  const g = s.game;
  const order = league.sport === 'soccer' ? [g.home, g.away] : [g.away, g.home];
  const status = g.state === 'pre' ? fmtDateTime(g.date) : g.statusDetail || g.statusText;
  return (
    <div
      className="scorebug card"
      style={{ '--c1': order[0].team.color ?? 'var(--accent)', '--c2': order[1].team.color ?? 'var(--accent-2)' } as React.CSSProperties}
    >
      <div className="sb-status">
        <StatusPill state={g.state} text={g.state === 'in' ? g.statusText : g.state === 'post' ? 'Final' : 'Upcoming'} />
        {g.note && <span className="muted small">{g.note}</span>}
      </div>
      <div className="sb-main">
        {order.map((c, i) => (
          <div key={c.homeAway} className={`sb-team ${i === 1 ? 'right' : ''}`}>
            <Link to={`/league/${league.key}/team/${c.team.id}`} className="sb-team-link">
              <TeamLogo team={c.team} size={84} />
              <span className="sb-name">{c.team.name}</span>
            </Link>
            <span className="muted small">
              {c.record ?? ''} {c.homeAway === 'home' ? '· Home' : '· Away'}
            </span>
          </div>
        ))}
        <div className="sb-score">
          {g.state === 'pre' ? (
            <span className="sb-vs">vs</span>
          ) : (
            <>
              <span className={order[0].winner ? 'win' : ''}>{order[0].score}</span>
              <span className="sb-dash">–</span>
              <span className={order[1].winner ? 'win' : ''}>{order[1].score}</span>
            </>
          )}
          <span className="sb-detail">{status}</span>
          {league.sport === 'soccer' && g.home.shootout != null && (
            <span className="muted small">Penalties {order[0].shootout}–{order[1].shootout}</span>
          )}
        </div>
      </div>
      <div className="sb-meta">
        {(s.venue?.name || g.venue) && (
          <span>
            <MapPin size={14} /> {s.venue?.name ?? g.venue}
            {s.venue?.city ? `, ${s.venue.city}` : ''}
          </span>
        )}
        {s.attendance ? (
          <span>
            <Users size={14} /> {fmtInt(s.attendance)}
          </span>
        ) : null}
        {g.broadcast && (
          <span>
            <Tv size={14} /> {g.broadcast}
          </span>
        )}
      </div>
    </div>
  );
}

function Linescore({ s, league }: { s: GameSummary; league: League }) {
  const g = s.game;
  const rows = [g.away, g.home];
  if (!rows.some((r) => r.linescores.length)) return null;
  const n = Math.max(s.periodLabels.length, ...rows.map((r) => r.linescores.length));
  const labels = s.periodLabels.slice(0, n);
  while (labels.length < n) labels.push(String(labels.length + 1));
  return (
    <Section title={league.sport === 'baseball' ? 'Line score' : 'Scoring by period'}>
      <div className="card flush">
        <div className="table-wrap">
          <table className="data linescore">
            <thead>
              <tr>
                <th className="left sticky">Team</th>
                {labels.map((l) => (
                  <th key={l}>{l}</th>
                ))}
                {s.hasRHE ? (
                  <>
                    <th className="strong">R</th>
                    <th>H</th>
                    <th>E</th>
                  </>
                ) : (
                  <th className="strong">T</th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.homeAway}>
                  <td className="left sticky">
                    <span className="team-cell">
                      <TeamLogo team={c.team} size={20} /> {c.team.abbreviation || c.team.shortName}
                    </span>
                  </td>
                  {labels.map((_, i) => (
                    <td key={i}>{c.linescores[i] ?? (g.state === 'post' && league.sport === 'baseball' && i >= c.linescores.length ? 'X' : '')}</td>
                  ))}
                  {s.hasRHE && s.rhe ? (
                    (c.homeAway === 'home' ? s.rhe.home : s.rhe.away).map((v, i) => (
                      <td key={i} className={i === 0 ? 'strong' : ''}>
                        {v}
                      </td>
                    ))
                  ) : (
                    <td className="strong">{c.score}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Section>
  );
}

function TeamStatsCompare({ s, league }: { s: GameSummary; league: League }) {
  if (!s.teamStats.length) return null;
  const g = s.game;
  const left = league.sport === 'soccer' ? g.home : g.away;
  const right = league.sport === 'soccer' ? g.away : g.home;
  const leftIsHome = left.homeAway === 'home';
  const num = (v: string) => {
    const m = v.match(/^-?[\d.]+/);
    return m ? parseFloat(m[0]) : NaN;
  };
  return (
    <Section title="Team stats">
      <div className="card compare">
        <div className="compare-head">
          <span className="team-cell">
            <TeamLogo team={left.team} size={24} /> {left.team.abbreviation}
          </span>
          <span className="team-cell">
            {right.team.abbreviation} <TeamLogo team={right.team} size={24} />
          </span>
        </div>
        {s.teamStats.map((st) => {
          const lv = leftIsHome ? st.home : st.away;
          const rv = leftIsHome ? st.away : st.home;
          const a = num(lv);
          const b = num(rv);
          const showBar = !isNaN(a) && !isNaN(b) && a + b > 0 && !/-/.test(lv.slice(1));
          const pct = showBar ? (a / (a + b)) * 100 : 50;
          return (
            <div className="compare-row" key={st.label}>
              <span className={`cv ${a > b ? 'lead' : ''}`}>{lv}</span>
              <div className="cl">
                <span>{st.label}</span>
                {showBar && (
                  <div className="bar2">
                    <i style={{ width: `${pct}%`, background: left.team.color ?? 'var(--accent)' }} />
                    <i style={{ width: `${100 - pct}%`, background: right.team.color ?? 'var(--accent-2)' }} />
                  </div>
                )}
              </div>
              <span className={`cv right ${b > a ? 'lead' : ''}`}>{rv}</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function BoxScore({ boxes, league }: { boxes: TeamBox[]; league: League }) {
  const [side, setSide] = useState(0);
  if (!boxes.length) return null;
  const box = boxes[Math.min(side, boxes.length - 1)];
  return (
    <Section
      title="Player stats"
      action={<Segmented value={String(side)} onChange={(v) => setSide(Number(v))} options={boxes.map((b, i) => ({ value: String(i), label: b.team.abbreviation || b.team.shortName }))} />}
    >
      {box.formation && <div className="muted small" style={{ marginBottom: 8 }}>Formation: {box.formation}</div>}
      {box.groups.map((g) => (
        <div className="card flush box-group" key={g.title}>
          <div className="box-title">
            <TeamLogo team={box.team} size={18} /> {g.title}
          </div>
          <ArrayTable
            labels={g.labels}
            firstHeader="Player"
            totals={g.totals}
            rows={g.rows.map((r) => ({
              key: r.id + g.title,
              firstSort: r.name,
              first: (
                <Link to={`/league/${league.key}/player/${r.id}`} className="player-cell">
                  <span className="pc-name">{r.name}</span>
                  <span className="muted tiny">
                    {r.jersey ? `#${r.jersey} ` : ''}
                    {r.position ?? ''}
                  </span>
                </Link>
              ),
              values: r.stats,
            }))}
          />
        </div>
      ))}
    </Section>
  );
}

const EVENT_ICON: Record<string, string> = {
  Goal: '⚽', 'Goal - Header': '⚽', 'Penalty - Scored': '⚽', 'Own Goal': '⚽', 'Yellow Card': '🟨', 'Red Card': '🟥', Substitution: '🔁',
  Touchdown: '🏈', 'Field Goal': '🥅', 'Passing Touchdown': '🏈', 'Rushing Touchdown': '🏈', Run: '⚾',
};

function Timeline({ s }: { s: GameSummary }) {
  if (!s.events.length) return null;
  const teams = new Map([s.game.home, s.game.away].map((c) => [c.team.id, c.team]));
  return (
    <Section title="Key events">
      <div className="card timeline">
        {s.events.map((e) => {
          const team = e.teamId ? teams.get(e.teamId) : undefined;
          return (
            <div key={e.id} className={`tl-item ${e.scoring ? 'scoring' : ''}`}>
              <span className="tl-clock">{e.clock ?? (e.period ? `P${e.period}` : '')}</span>
              <span className="tl-icon">{EVENT_ICON[e.type] ?? (e.scoring ? '★' : '•')}</span>
              {team ? <TeamLogo team={team} size={20} /> : <span style={{ width: 20 }} />}
              <div className="tl-text">
                <strong>{e.type}</strong>
                <span className="muted small">{e.text}</span>
              </div>
              {e.score && <span className="tl-score">{e.score}</span>}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function WinProb({ s }: { s: GameSummary }) {
  if (!s.winProbability) return null;
  const pts = s.winProbability;
  const w = 600;
  const h = 120;
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i / (pts.length - 1)) * w},${h - p.homePct * h}`).join(' ');
  const home = s.game.home.team;
  const away = s.game.away.team;
  return (
    <Section title="Win probability">
      <div className="card winprob">
        <div className="wp-labels">
          <span className="team-cell">
            <TeamLogo team={home} size={18} /> {home.abbreviation}
          </span>
          <span className="team-cell">
            <TeamLogo team={away} size={18} /> {away.abbreviation}
          </span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="wp-chart">
          <line x1="0" x2={w} y1={h / 2} y2={h / 2} className="wp-mid" />
          <path d={`${d} L${w},${h} L0,${h} Z`} fill={home.color ?? 'var(--accent)'} opacity="0.18" />
          <path d={d} fill="none" stroke={home.color ?? 'var(--accent)'} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </Section>
  );
}

export function GamePage() {
  const { lg, id } = useParams();
  const league = getLeague(lg);
  const nav = useNavigate();
  const q = useQuery({
    queryKey: ['summary', lg, id],
    queryFn: () => fetchSummary(league!, id!),
    enabled: !!league && !!id,
    refetchInterval: (query) => (query.state.data?.game.state === 'in' ? 15_000 : false),
  });
  if (!league) return <Navigate to="/" replace />;
  if (q.isLoading) return <Spinner label="Loading game" />;
  if (q.isLoadingError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const s = q.data!;
  const when = gameWhen(s.game.date);
  // Back to wherever the user came from; opened directly, go to that day's scores.
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? nav(-1) : nav(`/league/${league.key}?d=${when.ymd}`));
  const empty = !s.teamStats.length && !s.boxes.length && !s.events.length;
  return (
    <div className="page">
      <div className="game-topbar">
        <button className="icon-btn back-btn" onClick={back} aria-label="Back" title="Back">
          <ArrowLeft size={17} />
        </button>
        <div className="gt-text">
          <div className="crumbs">
            <Link to={`/league/${league.key}?d=${when.ymd}`} className="row gap-sm">
              <LeagueLogo league={league} size={18} /> {league.short}
            </Link>
            <span>/</span>
            <span className="muted">
              {league.sport === 'soccer'
                ? `${s.game.home.team.abbreviation} v ${s.game.away.team.abbreviation}`
                : `${s.game.away.team.abbreviation} @ ${s.game.home.team.abbreviation}`}
            </span>
          </div>
          <div className="gt-when">
            {when.date}
            {when.time && <span className="muted"> · {when.time}</span>}
          </div>
        </div>
        <DownloadButton build={() => gameCsv(s, league)} title="Download this game's stats as CSV" />
      </div>
      <Scorebug s={s} league={league} />
      {s.headline && (
        <div className="card recap">
          <strong>{s.headline}</strong>
          {s.articleText && <p className="muted small">{s.articleText}</p>}
        </div>
      )}
      <Linescore s={s} league={league} />
      <div className="two-col">
        <TeamStatsCompare s={s} league={league} />
        <div>
          <Timeline s={s} />
          <WinProb s={s} />
        </div>
      </div>
      <BoxScore boxes={s.boxes} league={league} />
      {empty && <Empty title={s.game.state === 'pre' ? 'Stats will appear once the game starts' : 'No detailed stats available for this game'} />}
      {s.officials.length > 0 && (
        <Section title="Officials">
          <div className="card muted small">{s.officials.join(' · ')}</div>
        </Section>
      )}
    </div>
  );
}
