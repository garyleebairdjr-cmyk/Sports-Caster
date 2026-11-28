export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
let nativeFetch: Promise<FetchFn> | undefined;

/**
 * In the desktop/mobile app, requests go through Tauri's native HTTP client
 * (no CORS restrictions, consistent user agent). In a plain browser, use fetch.
 */
function getFetch(): Promise<FetchFn> {
  if (!isTauri) return Promise.resolve(window.fetch.bind(window));
  nativeFetch ??= import('@tauri-apps/plugin-http')
    .then((m) => m.fetch as unknown as FetchFn)
    .catch(() => window.fetch.bind(window));
  return nativeFetch;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET JSON with retries for transient failures (network errors, 429, 5xx). */
export async function getJson<T = any>(url: string, signal?: AbortSignal, retries = 2): Promise<T> {
  const f = await getFetch();
  // Browser dev mode: route through the Vite proxy to sidestep missing CORS headers.
  const target = !isTauri && import.meta.env.DEV ? `/__proxy?url=${encodeURIComponent(url)}` : url;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await f(target, { signal, headers: { Accept: 'application/json' } });
      if (res.ok) return (await res.json()) as T;
      const transient = res.status === 429 || res.status >= 500;
      if (!transient || attempt >= retries) throw new HttpError(res.status, `Request failed (${res.status})`);
    } catch (e) {
      if (e instanceof HttpError || signal?.aborted || attempt >= retries) throw e;
    }
    await sleep(700 * (attempt + 1) + Math.random() * 400);
  }
}
