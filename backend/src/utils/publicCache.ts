interface CacheEntry<T> {
  value: T;
  freshUntil: number;
  staleUntil: number;
}

const cacheStore = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

const DEFAULT_TTL_MS = 60_000; // 1 minute fresh
const DEFAULT_STALE_MS = 5 * 60_000; // 5 minutes stale-while-revalidate

async function refreshKey<T>(
  key: string,
  ttlMs: number,
  staleMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const existingPromise = inFlight.get(key) as Promise<T> | undefined;
  if (existingPromise) {
    return existingPromise;
  }

  const promise = fetcher()
    .then((value) => {
      const now = Date.now();
      cacheStore.set(key, {
        value,
        freshUntil: now + ttlMs,
        staleUntil: now + ttlMs + staleMs
      });
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}

/**
 * Lightweight in-memory stale-while-revalidate cache for PUBLIC data only.
 * Never store private owner records in this cache.
 */
export async function getOrSetPublicCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS,
  staleMs = DEFAULT_STALE_MS
): Promise<T> {
  const now = Date.now();
  const entry = cacheStore.get(key) as CacheEntry<T> | undefined;

  if (entry) {
    if (now < entry.freshUntil) {
      return entry.value;
    }

    if (now < entry.staleUntil) {
      // Serve stale immediately and refresh in background
      void refreshKey(key, ttlMs, staleMs, fetcher).catch(() => undefined);
      return entry.value;
    }
  }

  return refreshKey(key, ttlMs, staleMs, fetcher);
}

export function invalidatePublicCacheKey(key: string): void {
  cacheStore.delete(key);
}

export function invalidatePublicCachePrefix(prefix: string): void {
  for (const key of cacheStore.keys()) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
}
