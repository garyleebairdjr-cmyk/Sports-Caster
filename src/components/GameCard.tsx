import { Link } from 'react-router-dom';
import type { Competitor, Game } from '../api/espn';
import type { League } from '../config/leagues';
import { fmtTime, sameDay } from '../lib/format';
import { StatusPill, TeamLogo } from './ui';

function Row({ c, game, sport }: { c: Competitor; game: Game; sport: string }) {
  const showScore = game.state !== 'pre' && c.score != null;
  const loser = game.state === 'post' && c.winner === false && (game.home.winner || game.away.winner);
  return (
    <div className={`gc-row ${loser ? 'dim' : ''}`}>
      <TeamLogo team={c.team} size={28} />
      <div className="gc-team">
        <span className="gc-name">
          {c.rank && <span className="rank">{c.rank}</span>}
          {c.team.shortName}
        </span>
        {c.record && <span className="gc-rec">{c.record}</span>}
      </div>
      {showScore && (
        <span className={`gc-score ${c.winner ? 'win' : ''}`}>
          {c.score}
          {sport === 'soccer' && c.shootout != null && <sup className="pens">({c.shootout})</sup>}
        </span>
      )}
    </div>
  );
}

export function GameCard({ game, league, showLeague }: { game: Game; league: League; showLeague?: boolean }) {
  const statusText =
    game.state === 'pre'
      ? sameDay(new Date(game.date), new Date())
        ? fmtTime(game.date)
        : `${new Date(game.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · ${fmtTime(game.date)}`
      : game.statusText;
  // Away team listed first in North American sports, home first for soccer.
  const order = league.sport === 'soccer' ? [game.home, game.away] : [game.away, game.home];
  return (
    <Link to={`/league/${league.key}/game/${game.id}`} className={`card game-card ${game.state === 'in' ? 'is-live' : ''}`}>
      <div className="gc-top">
        {showLeague ? <span className="gc-league">{league.short}</span> : <span className="gc-note">{game.note ?? ''}</span>}
        <StatusPill state={game.state} text={statusText} />
      </div>
      {order.map((c) => (
        <Row key={c.homeAway} c={c} game={game} sport={league.sport} />
      ))}
      <div className="gc-foot">
        <span className="truncate">{game.venue ?? ''}</span>
        {game.broadcast && <span className="truncate muted">{game.broadcast}</span>}
      </div>
    </Link>
  );
}
