import { describe, expect, it, vi } from 'vitest';
import { createAppFetch } from '../src/api/http';

const ok = () => new Response('{}', { status: 200 });
const T = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/';

describe('createAppFetch', () => {
  it('uses the web view and never loads the native client when it works', async () => {
    const web = vi.fn(async () => ok());
    const load = vi.fn();
    await createAppFetch(web, load)('https://site.api.espn.com/x');
    expect(load).not.toHaveBeenCalled();
  });
  it('falls back to native when blocked, then goes straight there for similar URLs', async () => {
    const web = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    const native = vi.fn(async () => ok());
    const f = createAppFetch(web, async () => native);
    expect((await f(T + '12')).status).toBe(200);
    await f(T + '34');
    expect(web).toHaveBeenCalledTimes(1);
    expect(native).toHaveBeenCalledTimes(2);
  });
  it('falls back on 403 but returns other errors as they are', async () => {
    const native = vi.fn(async () => ok());
    expect((await createAppFetch(async () => new Response('', { status: 403 }), async () => native)(T + '1')).status).toBe(200);
    expect((await createAppFetch(async () => new Response('', { status: 504 }), async () => native)(T + '1')).status).toBe(504);
    expect(native).toHaveBeenCalledTimes(1);
  });
  it('keeps trying the web view if both failed (offline is not a block)', async () => {
    const web = vi.fn(async () => { throw new TypeError('offline'); });
    const f = createAppFetch(web, async () => async () => { throw new Error('offline'); });
    await expect(f(T + '1')).rejects.toThrow();
    await expect(f(T + '1')).rejects.toThrow();
    expect(web).toHaveBeenCalledTimes(2);
  });
  it('does not retry natively when the caller cancelled', async () => {
    const c = new AbortController();
    c.abort();
    const native = vi.fn();
    await expect(createAppFetch(async () => { throw new DOMException('', 'AbortError'); }, async () => native)(T, { signal: c.signal })).rejects.toThrow();
    expect(native).not.toHaveBeenCalled();
  });
});
