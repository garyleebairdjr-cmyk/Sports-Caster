export type SportKind = 'soccer' | 'baseball' | 'football';

export interface League {
  /** Route key, unique across the app */
  key: string;
  name: string;
  short: string;
  sport: SportKind;
  /** ESPN sport path segment */
  espnSport: string;
  /** ESPN league path segment */
  espnLeague: string;
  /** Football-style weekly slates instead of daily */
  weekly?: boolean;
  /** Extra scoreboard query params (e.g. college groups) */
  scoreboardParams?: Record<string, string>;
  /** Whether a statistical leaders endpoint exists */
  hasLeaders?: boolean;
  logo: string;
  region: string;
}

const LOGO = 'https://a.espncdn.com/i/leaguelogos';

export const LEAGUES: League[] = [
  // ── American football ──────────────────────────────────────────────
  {
    key: 'nfl', name: 'National Football League', short: 'NFL', sport: 'football',
    espnSport: 'football', espnLeague: 'nfl', weekly: true, hasLeaders: true,
    logo: 'https://a.espncdn.com/i/teamlogos/leagues/500/nfl.png', region: 'USA',
  },
  {
    key: 'ncaaf', name: 'College Football (FBS)', short: 'NCAAF', sport: 'football',
    espnSport: 'football', espnLeague: 'college-football', weekly: true, hasLeaders: true,
    scoreboardParams: { groups: '80', limit: '300' },
    logo: 'https://a.espncdn.com/redesign/assets/img/icons/ESPN-icon-football-college.png', region: 'USA',
  },
  {
    key: 'ufl', name: 'United Football League', short: 'UFL', sport: 'football',
    espnSport: 'football', espnLeague: 'ufl', weekly: true,
    logo: 'https://a.espncdn.com/i/teamlogos/leagues/500/ufl.png', region: 'USA',
  },
  // ── Baseball ───────────────────────────────────────────────────────
  {
    key: 'mlb', name: 'Major League Baseball', short: 'MLB', sport: 'baseball',
    espnSport: 'baseball', espnLeague: 'mlb', hasLeaders: true,
    logo: 'https://a.espncdn.com/i/teamlogos/leagues/500/mlb.png', region: 'USA',
  },
  {
    key: 'ncaab', name: 'College Baseball', short: 'NCAA BSB', sport: 'baseball',
    espnSport: 'baseball', espnLeague: 'college-baseball',
    logo: 'https://a.espncdn.com/redesign/assets/img/icons/ESPN-icon-baseball.png', region: 'USA',
  },
  // ── Soccer / European football ─────────────────────────────────────
  { key: 'epl', name: 'English Premier League', short: 'Premier League', sport: 'soccer', espnSport: 'soccer', espnLeague: 'eng.1', logo: `${LOGO}/soccer/500/23.png`, region: 'England' },
  { key: 'laliga', name: 'Spanish LALIGA', short: 'LaLiga', sport: 'soccer', espnSport: 'soccer', espnLeague: 'esp.1', logo: `${LOGO}/soccer/500/15.png`, region: 'Spain' },
  { key: 'bundesliga', name: 'German Bundesliga', short: 'Bundesliga', sport: 'soccer', espnSport: 'soccer', espnLeague: 'ger.1', logo: `${LOGO}/soccer/500/10.png`, region: 'Germany' },
  { key: 'seriea', name: 'Italian Serie A', short: 'Serie A', sport: 'soccer', espnSport: 'soccer', espnLeague: 'ita.1', logo: `${LOGO}/soccer/500/12.png`, region: 'Italy' },
  { key: 'ligue1', name: 'French Ligue 1', short: 'Ligue 1', sport: 'soccer', espnSport: 'soccer', espnLeague: 'fra.1', logo: `${LOGO}/soccer/500/9.png`, region: 'France' },
  { key: 'eredivisie', name: 'Dutch Eredivisie', short: 'Eredivisie', sport: 'soccer', espnSport: 'soccer', espnLeague: 'ned.1', logo: `${LOGO}/soccer/500/11.png`, region: 'Netherlands' },
  { key: 'primeira', name: 'Portuguese Primeira Liga', short: 'Primeira Liga', sport: 'soccer', espnSport: 'soccer', espnLeague: 'por.1', logo: `${LOGO}/soccer/500/14.png`, region: 'Portugal' },
  { key: 'spl', name: 'Scottish Premiership', short: 'Premiership', sport: 'soccer', espnSport: 'soccer', espnLeague: 'sco.1', logo: `${LOGO}/soccer/500/45.png`, region: 'Scotland' },
  { key: 'championship', name: 'English Championship', short: 'Championship', sport: 'soccer', espnSport: 'soccer', espnLeague: 'eng.2', logo: `${LOGO}/soccer/500/24.png`, region: 'England' },
  { key: 'ucl', name: 'UEFA Champions League', short: 'Champions League', sport: 'soccer', espnSport: 'soccer', espnLeague: 'uefa.champions', logo: `${LOGO}/soccer/500/2.png`, region: 'Europe' },
  { key: 'uel', name: 'UEFA Europa League', short: 'Europa League', sport: 'soccer', espnSport: 'soccer', espnLeague: 'uefa.europa', logo: `${LOGO}/soccer/500/2310.png`, region: 'Europe' },
  { key: 'mls', name: 'Major League Soccer', short: 'MLS', sport: 'soccer', espnSport: 'soccer', espnLeague: 'usa.1', logo: `${LOGO}/soccer/500/19.png`, region: 'USA' },
  { key: 'nwsl', name: 'National Women\'s Soccer League', short: 'NWSL', sport: 'soccer', espnSport: 'soccer', espnLeague: 'usa.nwsl', logo: `${LOGO}/soccer/500/2323.png`, region: 'USA' },
  { key: 'ligamx', name: 'Mexican Liga MX', short: 'Liga MX', sport: 'soccer', espnSport: 'soccer', espnLeague: 'mex.1', logo: `${LOGO}/soccer/500/22.png`, region: 'Mexico' },
  { key: 'brasileirao', name: 'Brazilian Serie A', short: 'Brasileirão', sport: 'soccer', espnSport: 'soccer', espnLeague: 'bra.1', logo: `${LOGO}/soccer/500/85.png`, region: 'Brazil' },
  { key: 'worldcup', name: 'FIFA World Cup', short: 'World Cup', sport: 'soccer', espnSport: 'soccer', espnLeague: 'fifa.world', logo: `${LOGO}/soccer/500/4.png`, region: 'International' },
  { key: 'euro', name: 'UEFA European Championship', short: 'EURO', sport: 'soccer', espnSport: 'soccer', espnLeague: 'uefa.euro', logo: `${LOGO}/soccer/500/74.png`, region: 'International' },
];

export const SPORT_GROUPS: { sport: SportKind; label: string }[] = [
  { sport: 'soccer', label: 'Soccer' },
  { sport: 'football', label: 'American Football' },
  { sport: 'baseball', label: 'Baseball' },
];

export const FEATURED_LEAGUES = ['nfl', 'epl', 'mlb', 'laliga', 'ucl', 'ncaaf', 'mls', 'bundesliga', 'seriea'];

/** ESPN publishes a dark-background variant of most league logos. */
export function leagueLogo(l: League, dark: boolean): string {
  if (!dark) return l.logo;
  return l.logo.replace('/leaguelogos/soccer/500/', '/leaguelogos/soccer/500-dark/').replace('/teamlogos/leagues/500/', '/teamlogos/leagues/500-dark/');
}

export function getLeague(key: string | undefined): League | undefined {
  return LEAGUES.find((l) => l.key === key);
}
