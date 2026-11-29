// @vitest-environment node
import { createServer, type Server, type ServerResponse } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { HttpError, StallError, createAppFetch, createGetJson, type AppFetch } from '../src/api/http';
import { pool, poolStrict } from '../src/api/history';
import { createQueryClient } from '../src/lib/queryClient';
import { staleQueries } from '../src/components/StaleNotice';

const web: AppFetch = (u, i) => fetch(u, i);
let server: Server | undefined;
let hits = 0;
let closedEarly = 0;

async function serve(handle: (res: ServerResponse, hit: number) => void) {
  hits = closedEarly = 0;
  server = createServer((_, res) => {
    res.on('close', () => !res.writableFinished && closedEarly++);
    handle(res, ++hits);
  });
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${(server.address() as any).port}/x`;
}
afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
});

const get = (f: AppFetch = web, limits = [150, 150, 150]) => createGetJson(f, limits, 5);

describe('stalled downloads', () => {
  it('retries when the server never answers', async () => {
    const url = await serve((res, n) => n > 1 && res.end('{"a":1}'));
    expect(await get()(url)).toEqual({ a: 1 });
    expect(hits).toBe(2);
    await vi.waitFor(() => expect(closedEarly).toBe(1)); // the stuck request was cancelled
  });

  it('retries when the download stops part way', async () => {
    const url = await serve((res, n) => (n === 1 ? res.write('{"a":') : res.end('{"a":1}')));
    expect(await get()(url)).toEqual({ a: 1 });
    expect(hits).toBe(2);
  });

  it('never cuts off a slow download that keeps moving', async () => {
    const text = JSON.stringify({ name: 'Müller – ñ 日本', n: 12345 });
    const bytes = Buffer.from(text);
    const url = await serve((res) => {
      let i = 0; // one byte at a time, so characters are split across pieces
      const t = setInterval(() => (i < bytes.length ? res.write(bytes.subarray(i, ++i)) : (clearInterval(t), res.end())), 15);
    });
    const t0 = Date.now();
    expect(await get()(url)).toEqual(JSON.parse(text));
    expect(Date.now() - t0).toBeGreaterThan(450); // three times the silence limit
    expect(hits).toBe(1);
  });

  it('gives up with a StallError', async () => {
    const url = await serve(() => {});
    await expect(get()(url)).rejects.toBeInstanceOf(StallError);
    expect(hits).toBe(3);
  });

  it('gives up even if the client ignores cancellation', async () => {
    const stuck = vi.fn(() => new Promise<Response>(() => {}));
    await expect(get(stuck)('http://x/')).rejects.toBeInstanceOf(StallError);
    expect(stuck).toHaveBeenCalledTimes(3);
  });

  it('tries the native client after two stalls in the web view', async () => {
    const stuck = vi.fn(() => new Promise<Response>(() => {}));
    const native = vi.fn(async () => new Response('{"a":1}'));
    const app = createAppFetch(stuck, async () => native);
    expect(await get(app)('https://site.api.espn.com/x')).toEqual({ a: 1 });
    expect([stuck.mock.calls.length, native.mock.calls.length]).toEqual([2, 1]);
    // ...but the web view stays first choice for the next download
    await get(app)('https://site.api.espn.com/x');
    expect(stuck).toHaveBeenCalledTimes(4);
  });

  it('stops at once when the caller cancels', async () => {
    const url = await serve(() => {});
    const c = new AbortController();
    setTimeout(() => c.abort(), 30);
    await expect(get(web, [5000])(url, c.signal)).rejects.toThrow(/abort/i);
    expect(hits).toBe(1);
  });

  it('still does not retry a 404, and does retry a 503', async () => {
    let url = await serve((res) => res.writeHead(404).end());
    await expect(get()(url)).rejects.toBeInstanceOf(HttpError);
    expect(hits).toBe(1);
    server!.close();
    url = await serve((res, n) => (n === 1 ? res.writeHead(503).end() : res.end('{}')));
    expect(await get()(url)).toEqual({});
  });
});

describe('after a stall', () => {
  it('pool and poolStrict start no more work and reject', async () => {
    for (const run of [pool, poolStrict]) {
      const fn = vi.fn(async (n: number) => {
        if (n === 1) throw new StallError();
        return n;
      });
      await expect(run(Array.from({ length: 100 }, (_, i) => i), 4, fn)).rejects.toBeInstanceOf(StallError);
      expect(fn.mock.calls.length).toBeLessThan(10);
    }
  });

  it('pool still tolerates other failures', async () => {
    expect(await pool([1, 2, 3], 2, async (n) => { if (n === 2) throw new Error('x'); return n; })).toEqual([1, undefined, 3]);
  });

  it('React Query does not start the attempts over', async () => {
    const qc = createQueryClient();
    const fn = vi.fn(async () => { throw new StallError(); });
    const o = new QueryObserver(qc, { queryKey: ['s'], queryFn: fn });
    const stop = o.subscribe(() => {});
    await vi.waitFor(() => expect(o.getCurrentResult().isLoadingError).toBe(true));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(staleQueries(qc)).toHaveLength(0); // nothing older to show
    stop();
    qc.clear();
  });

  it('a failed refresh keeps the earlier data and flags it, until one succeeds', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let fail = false;
    const o = new QueryObserver(qc, { queryKey: ['g'], queryFn: async () => { if (fail) throw new StallError(); return 7; } });
    const stop = o.subscribe(() => {});
    await vi.waitFor(() => expect(o.getCurrentResult().data).toBe(7));
    fail = true;
    await o.refetch();
    expect(o.getCurrentResult().data).toBe(7);
    expect(o.getCurrentResult().isLoadingError).toBe(false);
    expect(staleQueries(qc)).toHaveLength(1);
    fail = false;
    await o.refetch();
    expect(staleQueries(qc)).toHaveLength(0);
    stop();
    qc.clear();
  });
});
