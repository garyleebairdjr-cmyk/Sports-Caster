import { beforeEach, describe, expect, it } from 'vitest';
import { applyConfig, sanitize } from '../src/config/remote';
import { FEATURED_LEAGUES, LEAGUES, getLeague } from '../src/config/leagues';
import { LEADER_DEFS } from '../src/config/leaders';
import { GAMES, getGames } from '../src/api/olympics';

const league = {
  key: 'superlig', name: 'Turkish Super Lig', short: 'Süper Lig', sport: 'soccer', espnSport: 'soccer',
  espnLeague: 'tur.1', logo: 'https://a.espncdn.com/i/leaguelogos/soccer/500/18.png', region: 'Turkey',
};

describe('remote config', () => {
  beforeEach(() => applyConfig(undefined));

  it('rejects unknown schema versions and non-objects', () => {
    expect(sanitize({ schema: 2 })).toBeUndefined();
    expect(sanitize(null)).toBeUndefined();
    expect(sanitize('x')).toBeUndefined();
  });

  it('keeps valid leagues and drops invalid ones', () => {
    const cfg = sanitize({
      schema: 1,
      leagues: [
        league,
        { ...league, key: 'bad1', logo: 'http://insecure.example/logo.png' },
        { ...league, key: 'bad2', sport: 'cricket' },
        { ...league, key: 'bad3', espnLeague: '../../etc' },
        { ...league, key: 'bad4', logo: 'javascript:alert(1)' },
      ],
    })!;
    expect(cfg.leagues!.map((l) => l.key)).toEqual(['superlig']);
  });

  it('adds new leagues, hides removed ones and updates featured', () => {
    const before = LEAGUES.length;
    applyConfig(sanitize({ schema: 1, leagues: [league], removeLeagues: ['ufl'], featured: ['superlig', 'nfl', 'nope'] }));
    expect(getLeague('superlig')?.espnLeague).toBe('tur.1');
    expect(getLeague('ufl')).toBeUndefined();
    expect(LEAGUES.length).toBe(before); // +1 added, -1 removed
    expect([...FEATURED_LEAGUES]).toEqual(['superlig', 'nfl']);
  });

  it('overrides an existing league by key', () => {
    applyConfig(sanitize({ schema: 1, leagues: [{ ...getLeague('epl')!, short: 'EPL' }] }));
    expect(getLeague('epl')?.short).toBe('EPL');
  });

  it('restores defaults when the config is removed', () => {
    applyConfig(sanitize({ schema: 1, leagues: [league], removeLeagues: ['nfl'] }));
    applyConfig(undefined);
    expect(getLeague('nfl')).toBeDefined();
    expect(getLeague('superlig')).toBeUndefined();
  });

  it('validates leader definitions and replaces per sport', () => {
    const cfg = sanitize({
      schema: 1,
      leaders: {
        baseball: [
          { label: 'Doubles', stat: 'batting.doubles' },
          { label: 'Bad', stat: 'batting doubles; drop' },
          { label: 'Share', stat: 'batting.avg', qualifyStat: 'batting.atBats', qualifyShare: 5 },
        ],
      },
    })!;
    applyConfig(cfg);
    expect(LEADER_DEFS.baseball.map((d) => d.label)).toEqual(['Doubles']);
    expect(LEADER_DEFS.football.length).toBeGreaterThan(5); // untouched defaults
  });

  it('adds Olympic Games and keeps them sorted newest first', () => {
    applyConfig(sanitize({ schema: 1, olympics: [{ year: 2036, season: 'summer', city: 'Test City', country: 'Testland', iso: 'in' }, { year: 1800, season: 'summer', city: 'x', country: 'y', iso: 'us' }] }));
    expect(getGames('2036-summer')?.city).toBe('Test City');
    expect(getGames('1800-summer')).toBeUndefined();
    expect(GAMES[0].year).toBe(2036);
  });

  it('accepts announcements only with https links', () => {
    expect(sanitize({ schema: 1, announcement: { id: 'a', text: 'Hello', url: 'https://example.com' } })!.announcement?.text).toBe('Hello');
    expect(sanitize({ schema: 1, announcement: { id: 'a', text: 'Hello', url: 'file:///etc/passwd' } })!.announcement).toBeUndefined();
  });

  it('accepts the shipped remote/config.json', async () => {
    const fs = await import('node:fs');
    const raw = JSON.parse(fs.readFileSync('remote/config.json', 'utf8'));
    expect(sanitize(raw)).toBeDefined();
  });
});
