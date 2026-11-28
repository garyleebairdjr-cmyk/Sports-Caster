export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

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
export function createAppFetch(web: FetchFn, loadNative: () => Promise<FetchFn>): FetchFn {
  const nativeOnly = new Set<string>();
  let native: Promise<FetchFn> | undefined;
  const viaNative = async (url: string, init?: RequestInit) => {
    native ??= loadNative().catch((e) => {
      native = undefined;
      throw e;
    });
    return (await native)(url, init);
  };
  return async (url, init) => {
    const key = shape(url);
    if (nativeOnly.has(key)) return viaNative(url, init);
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

const appFetch: FetchFn = isTauri
  ? createAppFetch(
      (u, i) => window.fetch(u, i),
      () => import('@tauri-apps/plugin-http').then((m) => m.fetch as unknown as FetchFn),
    )
  : (u, i) => window.fetch(u, i);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET JSON with retries for transient failures (network errors, 429, 5xx). */
export async function getJson<T = any>(url: string, signal?: AbortSignal, retries = 2): Promise<T> {
  // Browser dev mode: route through the Vite proxy to sidestep missing CORS headers.
  const target = !isTauri && import.meta.env.DEV ? `/__proxy?url=${encodeURIComponent(url)}` : url;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await appFetch(target, { signal, headers: { Accept: 'application/json' } });
      if (res.ok) return (await res.json()) as T;
      const transient = res.status === 429 || res.status >= 500;
      if (!transient || attempt >= retries) throw new HttpError(res.status, `Request failed (${res.status})`);
    } catch (e) {
      if (e instanceof HttpError || signal?.aborted || attempt >= retries) throw e;
    }
    await sleep(700 * (attempt + 1) + Math.random() * 400);
  }
}
