import type { SportKind } from '../config/leagues';

/** The season currently in progress (or most recently finished). Soccer seasons are labelled by starting year. */
export function currentSeason(sport: SportKind, now = new Date()) {
  const y = now.getFullYear();
  if (sport === 'soccer') return now.getMonth() >= 6 ? y : y - 1;
  if (sport === 'baseball') return now.getMonth() < 2 ? y - 1 : y;
  return now.getMonth() < 2 ? y - 1 : y; // football seasons run into Jan/Feb
}

export function seasonLabel(sport: SportKind, year: number) {
  return sport === 'soccer' ? `${year}–${String((year + 1) % 100).padStart(2, '0')}` : String(year);
}

/** Selectable seasons, newest first. */
export function seasonYears(sport: SportKind, floor = sport === 'soccer' ? 2001 : 2000) {
  const cur = currentSeason(sport);
  return Array.from({ length: cur - floor + 1 }, (_, i) => cur - i);
}
