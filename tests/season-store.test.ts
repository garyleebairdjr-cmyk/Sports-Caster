import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as http from '../src/api/http';
import { fetchRosterIds, forgetSeasons, seasonLeaders } from '../src/api/history';
import { MAX_AGE_MS, clearSaved, loadSeason, saveSeason, savedInfo } from '../src/lib/seasonStore';
import { currentSeason } from '../src/lib/seasons';

const page = (n: number, pages: number, count: number, ids: string[]) => ({
  pagination: { pages, count, page: n },
  categories: [{ name: 'batting', names: ['homeRuns'] }],
  athletes: ids.map((id) => ({ athlete: { id, displayName: `P${id}`, teamId: '16' }, categories: [{ name: 'batting', totals: [id] }] })),
});
const serve = (pages: Record<number, unknown>) =>
  vi.spyOn(http, 'getJson').mockImplementation(async (url: string) => {
    const v = pages[Number(url.match(/page=(\d+)/)![1])];
    if (v instanceof Error) throw v;
    return v as never;
  });
const HR = [{ label: 'HR', stat: 'batting.homeRuns' }];

beforeEach(async () => { await clearSaved(); forgetSeasons(); });
afterEach(() => vi.restoreAllMocks());

describe('season store', () => {
  it('round-trips values and reports size', async () => {
    expect(await saveSeason('k', { a: ['é', 1] })).toBe(true);
    expect(await loadSeason('k')).toEqual({ a: ['é', 1] });
    const info = await savedInfo();
    expect(info.entries).toBe(1);
    expect(info.bytes).toBeGreaterThan(0);
  });
  it('ignores expired entries', async () => {
    await saveSeason('k', 1, 0);
    expect(await loadSeason('k', MAX_AGE_MS + 1)).toBeUndefined();
  });
});

describe('damaged storage', () => {
  it('treats corrupt data as not saved instead of hanging', async () => {
    await saveSeason('k', { a: 1 });
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('sportscaster-seasons'); r.onsuccess = () => ok(r.result); });
    await new Promise<void>((ok) => {
      const st = db.transaction('seasons', 'readwrite').objectStore('seasons');
      st.put({ key: 'k', format: 1, savedAt: Date.now(), bytes: 3, gz: true, data: new Uint8Array([1, 2, 3]).buffer }).onsuccess = () => ok();
    });
    db.close();
    expect(await loadSeason('k')).toBeUndefined();
  });
});

describe('saved seasons', () => {
  it('serves a finished season from the device after the first download', async () => {
    const spy = serve({ 1: page(1, 2, 3, ['1', '2']), 2: page(2, 2, 3, ['3']) });
    expect((await fetchRosterIds('baseball', 'mlb', 2010, '16')).sort()).toEqual(['1', '2', '3']);
    expect(spy).toHaveBeenCalledTimes(2);
    forgetSeasons(); // like restarting the app
    expect((await fetchRosterIds('baseball', 'mlb', 2010, '16')).sort()).toEqual(['1', '2', '3']);
    const lead = await seasonLeaders('baseball', 'mlb', 2010, HR);
    expect(lead[0].leaders.map((l) => l.value)).toEqual(['3', '2', '1']);
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it('fails visibly and saves nothing when a page is missing, then recovers', async () => {
    serve({ 1: page(1, 2, 3, ['1', '2']), 2: new http.HttpError(504, 'timeout') });
    await expect(fetchRosterIds('baseball', 'mlb', 2011, '16')).rejects.toThrow();
    expect((await savedInfo()).entries).toBe(0);
    vi.restoreAllMocks();
    serve({ 1: page(1, 2, 3, ['1', '2']), 2: page(2, 2, 3, ['3']) });
    expect(await fetchRosterIds('baseball', 'mlb', 2011, '16')).toHaveLength(3);
  });
  it('rejects a season with fewer players than the feed says', async () => {
    serve({ 1: page(1, 1, 5, ['1', '2']) });
    await expect(fetchRosterIds('baseball', 'mlb', 2012, '16')).rejects.toThrow(/incomplete/);
  });
  it('never saves the season in progress', async () => {
    serve({ 1: page(1, 1, 1, ['1']) });
    await fetchRosterIds('baseball', 'mlb', currentSeason('baseball'), '16');
    expect((await savedInfo()).entries).toBe(0);
  });
});
