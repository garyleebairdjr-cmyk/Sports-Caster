import { Link, Navigate, useParams } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { ChevronRight, Sparkles } from 'lucide-react';
import { fetchScoreboard, type Game } from '../api/espn';
import { FEATURED_LEAGUES, LEAGUES, SPORT_GROUPS, getLeague, type League, type SportKind } from '../config/leagues';
import { usePrefs } from '../lib/prefs';
import { GameCard } from '../components/GameCard';
import { Empty, ErrorState, Section, SkeletonGrid, LeagueLogo } from '../components/ui';
import { SPORT_ICON } from '../components/Layout';
import { NewsList } from './league';
import { PlayerSearch } from './Explore';
import { useNavigate } from 'react-router-dom';

function useBoards(leagues: League[]) {
  return useQueries({
    queries: leagues.map((l) => ({
      queryKey: ['scoreboard', l.key, 'current'],
      queryFn: () => fetchScoreboard(l),
      refetchInterval: 60_000,
    })),
  });
}

/** A league that couldn't load must not look like one with no games. */
function BoardErrors({ boards }: { boards: ReturnType<typeof useBoards> }) {
  const failed = boards.filter((b) => b.isLoadingError);
  if (!failed.length) return null;
  const msg = `${failed.length} of ${boards.length} leagues couldn't be loaded`;
  return <ErrorState error={new Error(msg)} onRetry={() => failed.forEach((b) => void b.refetch())} />;
}

function rankGames(games: Game[]) {
  const today = new Date().toDateString();
  const w = (g: Game) => (g.state === 'in' ? 0 : new Date(g.date).toDateString() === today ? 1 : g.state === 'pre' ? 2 : 3);
  return [...games].sort((a, b) => w(a) - w(b) || (w(a) === 3 ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
}

function LeagueStrip({ league, games, loading }: { league: League; games: Game[]; loading: boolean }) {
  const today = new Date().toDateString();
  const relevant = rankGames(games).filter((g) => g.state === 'in' || new Date(g.date).toDateString() === today || league.weekly);
  const shown = (relevant.length ? relevant : rankGames(games)).slice(0, 6);
  if (!loading && !shown.length) return null;
  return (
    <Section
      title={
        <Link to={`/league/${league.key}`} className="row gap-sm">
          <LeagueLogo league={league} size={22} /> {league.short}
        </Link>
      }
      action={
        <Link to={`/league/${league.key}`} className="link-more">
          All {league.sport === 'soccer' ? 'matches' : 'games'} <ChevronRight size={14} />
        </Link>
      }
    >
      {loading ? (
        <SkeletonGrid count={3} />
      ) : (
        <div className="grid-cards">
          {shown.map((g) => (
            <GameCard key={g.id} game={g} league={league} />
          ))}
        </div>
      )}
    </Section>
  );
}

export function Home() {
  const { favorites } = usePrefs();
  const nav = useNavigate();
  const leagues = FEATURED_LEAGUES.map((k) => getLeague(k)!).filter(Boolean);
  const boards = useBoards(leagues);
  const all = boards.flatMap((b, i) => (b.data?.games ?? []).map((g) => ({ g, l: leagues[i] })));
  const live = all.filter((x) => x.g.state === 'in');
  const favGames = all.filter((x) => favorites.some((f) => f.league === x.l.key && (f.id === x.g.home.team.id || f.id === x.g.away.team.id)));
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  })();

  return (
    <div className="page">
      <div className="home-hero">
        <div>
          <div className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <h1>{greeting}</h1>
          <p className="muted">
            {live.length ? `${live.length} game${live.length > 1 ? 's' : ''} live right now across ${new Set(live.map((x) => x.l.key)).size} leagues.` : 'Scores, stats and standings from around the world.'}
          </p>
        </div>
        <div className="home-search">
          <PlayerSearch onPick={(h) => nav(`/explore/player?sport=${h.sport}&league=${h.league}&id=${h.id}`)} placeholder="Find a player's career…" />
          <Link to="/explore" className="link-more">
            <Sparkles size={14} /> Open the Explorer
          </Link>
        </div>
      </div>

      <div className="sport-chips">
        {SPORT_GROUPS.map((g) => (
          <Link key={g.sport} to={`/sport/${g.sport}`} className="chip lg">
            <span>{SPORT_ICON[g.sport]}</span> {g.label}
          </Link>
        ))}
        <Link to="/olympics" className="chip lg">
          <span>{SPORT_ICON.olympics}</span> Olympics
        </Link>
      </div>

      {favGames.length > 0 && (
        <Section title="Your teams">
          <div className="grid-cards">
            {rankGames(favGames.map((x) => x.g)).map((g) => {
              const l = favGames.find((x) => x.g === g)!.l;
              return <GameCard key={g.id} game={g} league={l} showLeague />;
            })}
          </div>
        </Section>
      )}

      {live.length > 0 && (
        <Section title={<span className="row gap-sm"><span className="live-dot" /> Live now</span>}>
          <div className="grid-cards">
            {live.map((x) => (
              <GameCard key={x.g.id} game={x.g} league={x.l} showLeague />
            ))}
          </div>
        </Section>
      )}

      <div className="home-grid">
        <div>
          <BoardErrors boards={boards} />
          {leagues.map((l, i) => (
            <LeagueStrip key={l.key} league={l} games={boards[i].data?.games ?? []} loading={boards[i].isLoading} />
          ))}
          {boards.every((b) => b.isSuccess) && !all.length && <Empty title="A quiet day" >No games in the featured leagues today. Browse a league from the menu.</Empty>}
        </div>
        <aside className="home-side">
          <Section title="NFL headlines">
            <NewsList league={getLeague('nfl')!} limit={5} compact />
          </Section>
          <Section title="Soccer headlines">
            <NewsList league={getLeague('epl')!} limit={5} compact />
          </Section>
        </aside>
      </div>
    </div>
  );
}

export function SportPage() {
  const { sport } = useParams();
  const group = SPORT_GROUPS.find((g) => g.sport === sport);
  const leagues = LEAGUES.filter((l) => l.sport === (sport as SportKind));
  const boards = useBoards(leagues);
  if (!group) return <Navigate to="/" replace />;
  return (
    <div className="page">
      <div className="league-head">
        <span className="hero-icon emoji">{SPORT_ICON[group.sport]}</span>
        <div>
          <div className="eyebrow">{leagues.length} competitions</div>
          <h1>{group.label}</h1>
        </div>
      </div>
      <div className="grid-leagues">
        {leagues.map((l, i) => {
          const games = boards[i].data?.games ?? [];
          const live = games.filter((g) => g.state === 'in').length;
          return (
            <Link key={l.key} to={`/league/${l.key}`} className="card league-tile">
              <LeagueLogo league={l} size={48} />
              <div>
                <strong>{l.short}</strong>
                <span className="muted tiny">{l.region}</span>
              </div>
              {live > 0 ? (
                <span className="pill pill-in"><span className="live-dot" />{live}</span>
              ) : games.length ? (
                <span className="muted tiny">{games.length} {l.weekly ? 'this week' : 'today'}</span>
              ) : null}
            </Link>
          );
        })}
      </div>
      <BoardErrors boards={boards} />
      {leagues.map((l, i) => (
        <LeagueStrip key={l.key} league={l} games={boards[i].data?.games ?? []} loading={boards[i].isLoading} />
      ))}
    </div>
  );
}
