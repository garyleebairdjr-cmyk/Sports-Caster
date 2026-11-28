import type { LeaderDef } from '../api/history';
import type { SportKind } from './leagues';

/**
 * Leader categories for past seasons, computed from each season's statistics feed.
 * `stat` is "category.statName" as published by the feed. These defaults can be
 * extended or replaced at runtime by the remote configuration (remote/config.json).
 */
export const LEADER_DEFS: Record<SportKind, LeaderDef[]> = {
  football: [
    { label: 'Passing Yards', stat: 'passing.passingYards' },
    { label: 'Passing Touchdowns', stat: 'passing.passingTouchdowns' },
    { label: 'Passer Rating', stat: 'derived.passerRating', qualifyStat: 'passing.passingAttempts', qualifyShare: 0.45 },
    { label: 'Rushing Yards', stat: 'rushing.rushingYards' },
    { label: 'Rushing Touchdowns', stat: 'rushing.rushingTouchdowns' },
    { label: 'Receptions', stat: 'receiving.receptions' },
    { label: 'Receiving Yards', stat: 'receiving.receivingYards' },
    { label: 'Receiving Touchdowns', stat: 'receiving.receivingTouchdowns' },
    { label: 'Total Tackles', stat: 'defensive.totalTackles' },
    { label: 'Sacks', stat: 'defensive.sacks' },
    { label: 'Interceptions', stat: 'defensiveinterceptions.interceptions' },
    { label: 'Total Points', stat: 'scoring.totalPoints' },
  ],
  baseball: [
    { label: 'Batting Average', stat: 'batting.avg', qualifyStat: 'batting.atBats', qualifyShare: 0.6 },
    { label: 'Home Runs', stat: 'batting.homeRuns' },
    { label: 'Runs Batted In', stat: 'batting.RBIs' },
    { label: 'Hits', stat: 'batting.hits' },
    { label: 'Stolen Bases', stat: 'batting.stolenBases' },
    { label: 'OPS', stat: 'batting.OPS', qualifyStat: 'batting.atBats', qualifyShare: 0.6 },
    { label: 'Wins', stat: 'pitching.wins' },
    { label: 'Earned Run Average', stat: 'pitching.ERA', lowerIsBetter: true, qualifyStat: 'pitching.innings', qualifyShare: 0.55 },
    { label: 'Strikeouts', stat: 'pitching.strikeouts' },
    { label: 'Saves', stat: 'pitching.saves' },
    { label: 'WHIP', stat: 'pitching.WHIP', lowerIsBetter: true, qualifyStat: 'pitching.innings', qualifyShare: 0.55 },
  ],
  soccer: [],
};
