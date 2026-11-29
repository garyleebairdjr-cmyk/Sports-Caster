import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, ExternalLink, MapPin, Search } from 'lucide-react';
import {
  GAMES, fetchAllTimeTable, fetchGamesFacts, fetchMedalTable, fetchNocMedals, flagUrl, getGames, isFuture, type MedalRow, type OlympicGames, type Season,
} from '../api/olympics';
import { openExternal } from '../lib/external';
import { DataTable, type Column } from '../components/StatTable';
import { Empty, ErrorState, Img, Section, Segmented, Spinner } from '../components/ui';

const Medal = ({ kind, n }: { kind: 'gold' | 'silver' | 'bronze'; n: number }) => (
  <span className={`medal medal-${kind}`} title={kind}>
    {n}
  </span>
);

function MedalTable({ rows, linkBase, totals }: { rows: MedalRow[]; linkBase?: string; totals?: number[] }) {
  const [filter, setFilter] = useState('');
  const list = rows.filter((r) => r.noc.toLowerCase().includes(filter.toLowerCase()));
  const max = Math.max(1, ...rows.map((r) => r.total));
  const cols: Column<MedalRow>[] = [
    { key: 'rank', label: 'Rank', align: 'center', sortValue: (r) => r.rank, render: (r) => <span className="pos">{r.rank}</span> },
    {
      key: 'noc',
      label: 'Nation',
      align: 'left',
      sticky: true,
      sortValue: (r) => r.noc,
      render: (r) => {
        const inner = (
          <span className="team-cell">
            <Img src={r.flag} className="flag" />
            <span className="truncate">{r.noc}</span>
            {r.host && <span className="pill tiny">Host</span>}
          </span>
        );
        return linkBase && r.page ? <Link to={`${linkBase}/${encodeURIComponent(r.page)}`}>{inner}</Link> : inner;
      },
    },
    { key: 'g', label: <span className="medal-dot gold" />, title: 'Gold', align: 'center', sortValue: (r) => r.gold, render: (r) => <Medal kind="gold" n={r.gold} /> },
    { key: 's', label: <span className="medal-dot silver" />, title: 'Silver', align: 'center', sortValue: (r) => r.silver, render: (r) => <Medal kind="silver" n={r.silver} /> },
    { key: 'b', label: <span className="medal-dot bronze" />, title: 'Bronze', align: 'center', sortValue: (r) => r.bronze, render: (r) => <Medal kind="bronze" n={r.bronze} /> },
    { key: 't', label: 'Total', sortValue: (r) => r.total, className: 'strong', render: (r) => r.total },
    {
      key: 'bar',
      label: '',
      className: 'hide-sm bar-col',
      render: (r) => (
        <div className="medal-bar" style={{ width: `${(r.total / max) * 100}%` }}>
          <i className="gold" style={{ flex: r.gold }} />
          <i className="silver" style={{ flex: r.silver }} />
          <i className="bronze" style={{ flex: r.bronze }} />
        </div>
      ),
    },
  ];
  return (
    <>
      <div className="toolbar">
        <label className="search">
          <Search size={15} />
          <input placeholder="Filter nations" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
        <span className="muted small">{rows.length} nations won medals</span>
      </div>
      <div className="card flush">
        <DataTable
          columns={cols}
          rows={list}
          rowKey={(r) => r.noc + r.rank}
          footer={
            totals ? (
              <tr>
                <td />
                <td className="left sticky">Total</td>
                {totals.map((t, i) => (
                  <td key={i} className={i === 3 ? 'right strong' : 'center'}>
                    {t.toLocaleString()}
                  </td>
                ))}
                <td className="hide-sm" />
              </tr>
            ) : undefined
          }
        />
      </div>
    </>
  );
}

function GamesCard({ g }: { g: OlympicGames }) {
  const future = isFuture(g);
  return (
    <Link to={`/olympics/${g.slug}`} className={`card games-card ${g.season}`}>
      <img src={flagUrl(g.iso)} alt="" className="games-flag" loading="lazy" />
      <div>
        <span className="games-year">{g.year}</span>
        <strong>{g.city}</strong>
        <span className="muted tiny">{g.country}</span>
      </div>
      {future && <span className="pill pill-pre">Upcoming</span>}
    </Link>
  );
}

export function OlympicsHome() {
  const [season, setSeason] = useState<Season>(() => (new Date().getMonth() < 6 && new Date().getFullYear() % 4 === 2 ? 'winter' : 'summer'));
  const [view, setView] = useState<'games' | 'alltime'>('games');
  const list = GAMES.filter((g) => g.season === season);
  const allTime = useQuery({ queryKey: ['olympics-alltime', season], queryFn: () => fetchAllTimeTable(season), enabled: view === 'alltime', staleTime: 24 * 3600_000 });
  return (
    <div className="page">
      <div className={`olympic-hero ${season}`}>
        <svg className="rings" viewBox="0 0 300 140" aria-hidden>
          {[
            [50, 50, '#0081C8'], [150, 50, 'currentColor'], [250, 50, '#EE334E'], [100, 90, '#FCB131'], [200, 90, '#00A651'],
          ].map(([cx, cy, c], i) => (
            <circle key={i} cx={cx as number} cy={cy as number} r="40" fill="none" stroke={c as string} strokeWidth="9" />
          ))}
        </svg>
        <div>
          <div className="eyebrow">Olympic Games</div>
          <h1>{season === 'summer' ? 'Summer Olympics' : 'Winter Olympics'}</h1>
          <p className="muted">Medal tables, host cities and national results for every Games since {season === 'summer' ? '1896' : '1924'}.</p>
        </div>
      </div>
      <div className="toolbar">
        <Segmented value={season} onChange={setSeason} options={[{ value: 'summer', label: '☀️ Summer' }, { value: 'winter', label: '❄️ Winter' }]} />
        <Segmented value={view} onChange={setView} options={[{ value: 'games', label: 'By Games' }, { value: 'alltime', label: 'All-time table' }]} />
      </div>
      {view === 'games' ? (
        <div className="grid-games">
          {list.map((g) => (
            <GamesCard key={g.slug} g={g} />
          ))}
        </div>
      ) : allTime.isLoading ? (
        <Spinner label="Loading all-time medal table" />
      ) : allTime.isLoadingError ? (
        <ErrorState error={allTime.error} onRetry={() => allTime.refetch()} />
      ) : allTime.data?.rows.length ? (
        <MedalTable rows={allTime.data.rows} />
      ) : (
        <Empty title="All-time table unavailable" />
      )}
    </div>
  );
}

export function GamesPage() {
  const { slug } = useParams();
  const g = getGames(slug);
  const facts = useQuery({ queryKey: ['games-facts', slug], queryFn: () => fetchGamesFacts(g!), enabled: !!g, staleTime: 24 * 3600_000 });
  const table = useQuery({ queryKey: ['medals', slug], queryFn: () => fetchMedalTable(g!), enabled: !!g && !isFuture(g), staleTime: 3600_000 });
  const idx = useMemo(() => GAMES.filter((x) => x.season === g?.season), [g]);
  if (!g) return <Navigate to="/olympics" replace />;
  const pos = idx.indexOf(g);
  const prev = idx[pos + 1];
  const next = idx[pos - 1];
  const title = `${g.year} ${g.season === 'summer' ? 'Summer' : 'Winter'} Olympics`;
  return (
    <div className="page">
      <div className="crumbs">
        <Link to="/olympics">Olympics</Link>
        <span>/</span>
        <span className="muted">{title}</span>
      </div>
      <div className={`olympic-hero games ${g.season}`}>
        {facts.data?.emblem ? <Img src={facts.data.emblem} className="games-emblem" /> : <img src={flagUrl(g.iso, 160)} className="games-emblem flag-emblem" alt="" />}
        <div className="grow">
          <div className="eyebrow row gap-sm">
            <img src={flagUrl(g.iso)} className="flag" alt="" /> {g.country}
          </div>
          <h1>
            {g.city} {g.year}
          </h1>
          <p className="muted">{title}</p>
        </div>
        <div className="row gap">
          {prev && (
            <Link to={`/olympics/${prev.slug}`} className="btn ghost sm">
              ‹ {prev.city} {prev.year}
            </Link>
          )}
          {next && (
            <Link to={`/olympics/${next.slug}`} className="btn ghost sm">
              {next.city} {next.year} ›
            </Link>
          )}
        </div>
      </div>

      {facts.data && facts.data.facts.length > 0 && (
        <div className="kpis">
          {facts.data.facts.slice(0, 8).map((f) => (
            <div className="kpi card" key={f.label}>
              <span className="kpi-v sm">{f.value.length > 60 ? `${f.value.slice(0, 60)}…` : f.value}</span>
              <span className="kpi-l">{f.label}</span>
            </div>
          ))}
        </div>
      )}
      {facts.data?.summary && (
        <div className="card recap">
          <p className="small">{facts.data.summary}</p>
          <button className="btn ghost sm" onClick={() => openExternal(`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`)}>
            Read more <ExternalLink size={13} />
          </button>
        </div>
      )}

      <Section title="Medal table">
        {isFuture(g) ? (
          <Empty icon={<Calendar size={28} className="muted" />} title="These Games haven't happened yet">
            <span className="row gap-sm center"><MapPin size={14} /> {g.city}, {g.country} · {g.year}</span>
          </Empty>
        ) : table.isLoading ? (
          <Spinner label="Loading medal table" />
        ) : table.isLoadingError ? (
          <ErrorState error={table.error} onRetry={() => table.refetch()} />
        ) : !table.data?.rows.length ? (
          <Empty title="Medal table unavailable" />
        ) : (
          <MedalTable rows={table.data.rows} totals={table.data.totals} linkBase={`/olympics/${g.slug}/noc`} />
        )}
      </Section>
    </div>
  );
}

export function NocPage() {
  const { slug, page } = useParams();
  const g = getGames(slug);
  const [medalFilter, setMedalFilter] = useState<'all' | 'gold' | 'silver' | 'bronze'>('all');
  const q = useQuery({ queryKey: ['noc', page], queryFn: () => fetchNocMedals(page!), enabled: !!page, staleTime: 24 * 3600_000 });
  const parent = useQuery({ queryKey: ['medals', slug], queryFn: () => fetchMedalTable(g!), enabled: !!g });
  if (!g || !page) return <Navigate to="/olympics" replace />;
  const row = parent.data?.rows.find((r) => r.page === decodeURIComponent(page));
  const name = decodeURIComponent(page).replace(/_/g, ' ');
  const medalists = (q.data?.medalists ?? []).filter((m) => medalFilter === 'all' || m.medal === medalFilter);
  return (
    <div className="page">
      <div className="crumbs">
        <Link to="/olympics">Olympics</Link>
        <span>/</span>
        <Link to={`/olympics/${g.slug}`}>
          {g.city} {g.year}
        </Link>
        <span>/</span>
        <span className="muted">{row?.noc ?? name}</span>
      </div>
      <div className="league-head">
        {row?.flag && <Img src={row.flag} className="flag-lg" />}
        <div>
          <div className="eyebrow">{g.city} {g.year}</div>
          <h1>{row?.noc ?? name}</h1>
        </div>
      </div>
      {row && (
        <div className="kpis">
          <div className="kpi card"><span className="kpi-v">#{row.rank}</span><span className="kpi-l">Rank</span></div>
          <div className="kpi card"><span className="kpi-v"><Medal kind="gold" n={row.gold} /></span><span className="kpi-l">Gold</span></div>
          <div className="kpi card"><span className="kpi-v"><Medal kind="silver" n={row.silver} /></span><span className="kpi-l">Silver</span></div>
          <div className="kpi card"><span className="kpi-v"><Medal kind="bronze" n={row.bronze} /></span><span className="kpi-l">Bronze</span></div>
          <div className="kpi card"><span className="kpi-v">{row.total}</span><span className="kpi-l">Total</span></div>
        </div>
      )}
      {q.isLoading ? (
        <Spinner label="Loading national results" />
      ) : q.isLoadingError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <>
          {q.data?.bySport && (
            <Section title="Medals by sport">
              <div className="card flush">
                <DataTable
                  rows={q.data.bySport}
                  rowKey={(r) => r.sport}
                  initialSort={{ key: 't', dir: 'desc' }}
                  columns={[
                    { key: 'sport', label: 'Sport', align: 'left', sortValue: (r) => r.sport, render: (r) => r.sport },
                    { key: 'g', label: <span className="medal-dot gold" />, align: 'center', sortValue: (r) => r.gold, render: (r) => <Medal kind="gold" n={r.gold} /> },
                    { key: 's', label: <span className="medal-dot silver" />, align: 'center', sortValue: (r) => r.silver, render: (r) => <Medal kind="silver" n={r.silver} /> },
                    { key: 'b', label: <span className="medal-dot bronze" />, align: 'center', sortValue: (r) => r.bronze, render: (r) => <Medal kind="bronze" n={r.bronze} /> },
                    { key: 't', label: 'Total', sortValue: (r) => r.total, className: 'strong', render: (r) => r.total },
                  ]}
                />
              </div>
            </Section>
          )}
          {q.data && q.data.medalists.length > 0 ? (
            <Section
              title="Medalists"
              action={<Segmented value={medalFilter} onChange={setMedalFilter} options={[{ value: 'all', label: 'All' }, { value: 'gold', label: 'Gold' }, { value: 'silver', label: 'Silver' }, { value: 'bronze', label: 'Bronze' }]} />}
            >
              <div className="card flush">
                <DataTable
                  rows={medalists}
                  rowKey={(r) => r.medal + r.name + r.event}
                  columns={[
                    { key: 'm', label: '', align: 'center', render: (r) => <span className={`medal-dot ${r.medal}`} /> },
                    { key: 'name', label: 'Athlete / Team', align: 'left', sortValue: (r) => r.name, render: (r) => <strong>{r.name}</strong> },
                    { key: 'sport', label: 'Sport', align: 'left', sortValue: (r) => r.sport, render: (r) => r.sport },
                    { key: 'event', label: 'Event', align: 'left', sortValue: (r) => r.event, render: (r) => <span className="muted">{r.event}</span> },
                    { key: 'date', label: 'Date', align: 'left', className: 'hide-sm', render: (r) => <span className="muted">{r.date}</span> },
                  ]}
                />
              </div>
            </Section>
          ) : (
            !q.data?.bySport && <Empty title="Detailed results unavailable for this nation" />
          )}
        </>
      )}
    </div>
  );
}
