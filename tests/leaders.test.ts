import { afterEach, describe, expect, it, vi } from 'vitest';
import * as http from '../src/api/http';
import { passerRating, seasonLeaders } from '../src/api/history';

const athlete = (id: string, team: string, batting: string[], pitching: string[]) => ({
  athlete: { id, displayName: `Player ${id}`, teamId: team, position: { abbreviation: 'P' } },
  categories: [
    { name: 'batting', totals: batting },
    { name: 'pitching', totals: pitching },
  ],
});

const page = {
  pagination: { pages: 1 },
  categories: [
    { name: 'batting', names: ['atBats', 'avg', 'homeRuns'] },
    { name: 'pitching', names: ['innings', 'ERA'] },
  ],
  athletes: [
    athlete('1', '16', ['550', '.300', '30'], ['-', '-']),
    athlete('2', '16', ['20', '.450', '2'], ['-', '-']), // not qualified for AVG
    athlete('3', '10', ['500', '.320', '41'], ['-', '-']),
    athlete('4', '10', ['-', '-', '-'], ['200.1', '2.10']),
    athlete('5', '10', ['-', '-', '-'], ['15.0', '0.50']), // not qualified for ERA
    athlete('6', '16', ['-', '-', '-'], ['190.0', '3.05']),
  ],
};

describe('seasonLeaders', () => {
  afterEach(() => vi.restoreAllMocks());

  it('ranks counting stats, applies qualifiers and lower-is-better', async () => {
    vi.spyOn(http, 'getJson').mockResolvedValue(page);
    const res = await seasonLeaders('baseball', 'mlb', 1999, [
      { label: 'AVG', stat: 'batting.avg', qualifyStat: 'batting.atBats', qualifyShare: 0.6 },
      { label: 'HR', stat: 'batting.homeRuns' },
      { label: 'ERA', stat: 'pitching.ERA', lowerIsBetter: true, qualifyStat: 'pitching.innings', qualifyShare: 0.55 },
    ]);
    const by = Object.fromEntries(res.map((c) => [c.name, c.leaders.map((l) => l.athleteId)]));
    expect(by.AVG).toEqual(['3', '1']);
    expect(by.HR).toEqual(['3', '1', '2']);
    expect(by.ERA).toEqual(['4', '6']);
    expect(res.find((c) => c.name === 'HR')!.leaders[0]).toMatchObject({ rank: 1, value: '41', teamId: '10' });
  });
});

describe('passerRating', () => {
  it('matches the official NFL formula (Drew Brees 2015 = 101.0)', () => {
    expect(passerRating(428, 627, 4870, 32, 11)!.toFixed(1)).toBe('101.0');
  });
  it('caps at a perfect 158.3', () => {
    expect(passerRating(20, 20, 400, 6, 0)!.toFixed(1)).toBe('158.3');
  });
  it('uses NCAA passing efficiency for college', () => {
    expect(passerRating(10, 20, 200, 2, 1, true)!.toFixed(1)).toBe('157.0');
  });
  it('is undefined without attempts', () => {
    expect(passerRating(0, 0, 0, 0, 0)).toBeUndefined();
  });
});
