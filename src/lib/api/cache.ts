import { clear, createStore as createIdbStore, del, get, keys, set } from 'idb-keyval';

export const CACHE_VERSION = 1;
const MAX_ENTRIES = 300;

export interface CacheEntry<T = unknown> {
  v: number;
  etag: string | null;
  data: T;
  storedAt: number;
  tokenHash: string;
}

let idb: ReturnType<typeof createIdbStore> | null | undefined;
function store() {
  if (idb === undefined) {
    try {
      idb = typeof indexedDB === 'undefined' ? null : createIdbStore('scouted', 'responses');
    } catch {
      idb = null;
    }
  }
  return idb;
}

/** Memory first, then IndexedDB. Anything from an older cache version is ignored. */
const memory = new Map<string, CacheEntry>();

export async function readCache<T>(key: string): Promise<CacheEntry<T> | undefined> {
  const hit = memory.get(key);
  if (hit) return hit as CacheEntry<T>;
  const target = store();
  if (!target) return undefined;
  try {
    const stored = (await get<CacheEntry<T>>(key, target)) ?? undefined;
    if (!stored || stored.v !== CACHE_VERSION) return undefined;
    memory.set(key, stored);
    return stored;
  } catch {
    return undefined;
  }
}

export async function writeCache<T>(key: string, entry: Omit<CacheEntry<T>, 'v'>): Promise<void> {
  const full = { ...entry, v: CACHE_VERSION };
  memory.set(key, full);
  const target = store();
  if (!target) return;
  try {
    await set(key, full, target);
    if (memory.size > MAX_ENTRIES) await evictOldest(target);
  } catch {
    // Storage full or blocked: memory still has it for this visit.
  }
}

async function evictOldest(target: NonNullable<ReturnType<typeof store>>): Promise<void> {
  const all = await keys<string>(target);
  const entries = await Promise.all(
    all.map(async (key) => ({ key, at: (await get<CacheEntry>(key, target))?.storedAt ?? 0 })),
  );
  entries.sort((a, b) => a.at - b.at);
  for (const { key } of entries.slice(0, entries.length - MAX_ENTRIES)) {
    memory.delete(key);
    await del(key, target);
  }
}

/** Test helper. */
export function clearMemoryCache(): void {
  memory.clear();
}

/** Empties both layers. Used by tests, and available for a "clear saved data" control. */
export async function clearCache(): Promise<void> {
  memory.clear();
  const target = store();
  if (target) await clear(target);
}
