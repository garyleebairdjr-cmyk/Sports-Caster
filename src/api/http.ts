export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The server went silent: nothing arrived for too long, even after retrying. */
export class StallError extends Error {
  constructor() {
    super('The server stopped responding');
  }
}

/** For callers that treat an error as "no data": a stall means "unknown", so pass it on. */
export function rethrowStall(e: unknown) {
  if (e instanceof StallError) throw e;
}

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;
export type AppFetch = (input: string, init?: RequestInit, preferNative?: boolean) => Promise<Response>;

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Endpoint shape, so one blocked team page marks every team page: ids become ":n". */
const shape = (url: string) => {
  const u = new URL(url);
  return u.origin + u.pathname.replace(/\d+/g, ':n');
};

/**
 * Downloads for the installed app.
 *
 * The web view's own fetch comes first. Tauri's native client hands a response
 * to the page in ~4 KB pieces, which on a phone took ~70 s for a 14 MB page that
 * the web view downloads in under a second. Native is the fallback for feeds that
 * refuse cross-origin requests (no CORS headers) or the web view's user agent.
 */
export function createAppFetch(web: FetchFn, loadNative: () => Promise<FetchFn>): AppFetch {
  const nativeOnly = new Set<string>();
  let native: Promise<FetchFn> | undefined;
  const viaNative = async (url: string, init?: RequestInit) => {
    native ??= loadNative().catch((e) => {
      native = undefined;
      throw e;
    });
    return (await native)(url, init);
  };
  return async (url, init, preferNative) => {
    const key = shape(url);
    if (preferNative || nativeOnly.has(key)) return viaNative(url, init);
    try {
      const res = await web(url, init);
      if (res.status !== 403) return res;
    } catch (e) {
      if (init?.signal?.aborted) throw e;
    }
    const res = await viaNative(url, init);
    if (res.ok) nativeOnly.add(key);
    return res;
  };
}

const appFetch: AppFetch = isTauri
  ? createAppFetch(
      (u, i) => window.fetch(u, i),
      () => import('@tauri-apps/plugin-http').then((m) => m.fetch as unknown as FetchFn),
    )
  : (u, i) => window.fetch(u, i);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** How long a download may be silent (no response, or no further data) on each attempt. */
const SILENCE_MS = [15_000, 25_000, 35_000];

/**
 * One GET, abandoned if nothing arrives for `silence` ms. Only silence counts, so
 * a slow download that keeps moving is never cut off. The wait races the request
 * rather than relying on abort(), which a stuck client may ignore.
 */
async function getText(fetchFn: AppFetch, url: string, signal: AbortSignal | undefined, silence: number, preferNative: boolean): Promise<string> {
  if (signal?.aborted) throw signal.reason;
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let fail!: (e: unknown) => void;
  const gaveUp = new Promise<never>((_, reject) => (fail = reject));
  gaveUp.catch(() => {});
  const stop = (e: unknown) => {
    fail(e);
    ctl.abort();
  };
  const heard = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stop(new StallError()), silence);
  };
  const onAbort = () => stop(signal!.reason);
  signal?.addEventListener('abort', onAbort);
  const run = async () => {
    const res = await fetchFn(url, { signal: ctl.signal, headers: { Accept: 'application/json' } }, preferNative);
    heard();
    if (!res.ok) {
      void res.body?.cancel().catch(() => {});
      throw new HttpError(res.status, `Request failed (${res.status})`);
    }
    if (!res.body) return res.text();
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const parts: string[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      heard();
      parts.push(decoder.decode(value, { stream: true }));
    }
    parts.push(decoder.decode());
    return parts.join('');
  };
  try {
    heard();
    const work = run();
    work.catch(() => {}); // may reject after we have given up on it
    return await Promise.race([work, gaveUp]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** GET JSON with retries for transient failures (stalls, network errors, 429, 5xx). */
export function createGetJson(fetchFn: AppFetch, silenceMs = SILENCE_MS, pause = 700) {
  return async function getJson<T = any>(url: string, signal?: AbortSignal, retries = 2): Promise<T> {
    let stalls = 0;
    for (let attempt = 0; ; attempt++) {
      try {
        // After two stalls, try the other client in case the web view's own networking is stuck.
        const text = await getText(fetchFn, url, signal, silenceMs[Math.min(attempt, silenceMs.length - 1)], stalls >= 2);
        return JSON.parse(text) as T;
      } catch (e) {
        if (e instanceof StallError) stalls++;
        const permanent = e instanceof HttpError && e.status !== 429 && e.status < 500;
        if (permanent || signal?.aborted || attempt >= retries) throw e;
      }
      await sleep(pause * (attempt + 1) + Math.random() * pause * 0.6);
    }
  };
}

// Browser dev mode: route through the Vite proxy to sidestep missing CORS headers.
const target = (url: string) => (!isTauri && import.meta.env.DEV ? `/__proxy?url=${encodeURIComponent(url)}` : url);

export const getJson = createGetJson((url, init, preferNative) => appFetch(target(url), init, preferNative));
