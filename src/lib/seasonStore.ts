/**
 * On-device storage for finished seasons (IndexedDB, gzip-compressed).
 *
 * Finished seasons don't change, so once downloaded they are kept on the device.
 * Every operation is best effort: if storage is unavailable, full or corrupt,
 * callers simply download again.
 */
const DB_NAME = 'sportscaster-seasons';
const STORE = 'seasons';
/** Bump when the saved shape changes; older entries are then ignored. */
const FORMAT = 1;
/** Leagues occasionally correct old records, so refresh now and then. */
export const MAX_AGE_MS = 180 * 24 * 3600_000;

interface Entry {
  key: string;
  format: number;
  savedAt: number;
  bytes: number;
  gz: boolean;
  data: ArrayBuffer;
}

let dbPromise: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Storage is busy'));
  }).catch((e) => {
    dbPromise = undefined;
    throw e;
  });
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = op(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
  });
}

const canGzip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function through(data: Uint8Array, stream: { readable: ReadableStream; writable: WritableStream }): Promise<ArrayBuffer> {
  const writer = stream.writable.getWriter();
  const write = async () => {
    await writer.write(data);
    await writer.close();
  };
  // Both together: if the data is corrupt either side can fail, and neither may be left waiting.
  const [out] = await Promise.all([new Response(stream.readable).arrayBuffer(), write()]);
  return out;
}

export async function saveSeason(key: string, value: unknown, now = Date.now()): Promise<boolean> {
  try {
    const raw = new TextEncoder().encode(JSON.stringify(value));
    const gz = canGzip();
    const data = gz ? await through(raw, new CompressionStream('gzip')) : (raw.slice().buffer as ArrayBuffer);
    const entry: Entry = { key, format: FORMAT, savedAt: now, bytes: data.byteLength, gz, data };
    await run('readwrite', (s) => s.put(entry));
    return true;
  } catch {
    return false;
  }
}

export async function loadSeason<T>(key: string, now = Date.now()): Promise<T | undefined> {
  try {
    const e = (await run('readonly', (s) => s.get(key))) as Entry | undefined;
    if (!e || e.format !== FORMAT || now - e.savedAt > MAX_AGE_MS) return undefined;
    const raw = e.gz ? await through(new Uint8Array(e.data), new DecompressionStream('gzip')) : e.data;
    return JSON.parse(new TextDecoder().decode(raw)) as T;
  } catch {
    return undefined;
  }
}

export async function savedInfo(): Promise<{ entries: number; bytes: number }> {
  try {
    const all = (await run('readonly', (s) => s.getAll())) as Entry[];
    return { entries: all.length, bytes: all.reduce((n, e) => n + e.bytes, 0) };
  } catch {
    return { entries: 0, bytes: 0 };
  }
}

export async function clearSaved(): Promise<void> {
  await run('readwrite', (s) => s.clear());
}
