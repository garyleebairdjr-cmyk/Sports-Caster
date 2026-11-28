import { describe, expect, it } from 'vitest';
import { currentSeason, seasonLabel, seasonYears } from '../src/lib/seasons';
import { summarizeSeason, type Game } from '../src/api/espn';
import { yearRanges } from '../src/api/history';

const team = (id: string) => ({ id, name: id, shortName: id, abbreviation: id });
function game(id: string, home: string, away: string, hs: number, as: number, state: Game['state'] = 'post'): Game {
  return {
    id, date: '2015-10-01T00:00Z', name: '', state, statusText: '', statusDetail: '', leaders: [],
    home: { team: team(home), homeAway: 'home', score: String(hs), winner: hs > as, linescores: [] },
    away: { team: team(away), homeAway: 'away', score: String(as), winner: as > hs, linescores: [] },
  };
}

describe('seasons', () => {
  it('labels soccer seasons across two years', () => {
    expect(seasonLabel('soccer', 2015)).toBe('2015–16');
    expect(seasonLabel('soccer', 1999)).toBe('1999–00');
    expect(seasonLabel('baseball', 2016)).toBe('2016');
  });

  it('works out the current season', () => {
    expect(currentSeason('football', new Date(2027, 0, 20))).toBe(2026); // playoffs
    expect(currentSeason('soccer', new Date(2026, 10, 1))).toBe(2026);
    expect(currentSeason('soccer', new Date(2027, 3, 1))).toBe(2026);
    expect(currentSeason('baseball', new Date(2026, 6, 1))).toBe(2026);
  });

  it('lists seasons newest first down to the floor', () => {
    const ys = seasonYears('baseball', 2020);
    expect(ys[ys.length - 1]).toBe(2020);
    expect(ys[0]).toBeGreaterThan(ys[1]);
  });
});

describe('summarizeSeason', () => {
  it('computes record, splits and points for a US team', () => {
    const games = [game('1', 'KC', 'DEN', 24, 10), game('2', 'NE', 'KC', 30, 27), game('3', 'KC', 'NE', 20, 20), game('4', 'KC', 'LV', 0, 0, 'pre')];
    const s = summarizeSeason(games, 'KC', 'football')!;
    expect(s.record).toBe('1-1-1');
    const v = Object.fromEntries(s.stats.map((x) => [x.label, x.value]));
    expect(v['Home']).toBe('1-0-1');
    expect(v['Away']).toBe('0-1');
    expect(v['Points for']).toBe('71');
    expect(v['Points against']).toBe('60');
    expect(v['Differential']).toBe('+11');
    expect(v['Games played']).toBe('3');
  });

  it('uses W-D-L and league points for soccer', () => {
    const s = summarizeSeason([game('1', 'ARS', 'CHE', 2, 0), game('2', 'LIV', 'ARS', 1, 1)], 'ARS', 'soccer')!;
    expect(s.record).toBe('1-1-0');
    expect(s.stats.find((x) => x.label === 'Points')!.value).toBe('4');
  });

  it('keeps playoff games out of the regular-season record', () => {
    const playoff = { ...game('9', 'KC', 'HOU', 30, 0), postseason: true };
    const s = summarizeSeason([game('1', 'KC', 'DEN', 24, 10), playoff], 'KC', 'football')!;
    expect(s.record).toBe('1-0');
    expect(s.stats.find((x) => x.label === 'Postseason')!.value).toBe('1-0');
  });

  it('returns undefined when no games are complete', () => {
    expect(summarizeSeason([game('1', 'A', 'B', 0, 0, 'pre')], 'A', 'football')).toBeUndefined();
  });
});

describe('yearRanges', () => {
  it('collapses consecutive years', () => {
    expect(yearRanges([2012, 2013, 2014, 2016], 'football')).toBe('2012–14, 2016');
    expect(yearRanges([2001], 'baseball')).toBe('2001');
  });
  it('shows soccer seasons as spans', () => {
    expect(yearRanges([2012, 2013], 'soccer')).toBe('2012–14');
    expect(yearRanges([2019], 'soccer')).toBe('2019–20');
  });
});
