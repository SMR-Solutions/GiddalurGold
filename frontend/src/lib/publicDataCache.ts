interface ClientCacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const memoryCache = new Map<string, ClientCacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

const DEFAULT_FRESH_MS = 30_000; // 30 seconds fresh before background refresh

export function getCachedPublicData<T>(key: string): T | null {
  const entry = memoryCache.get(key) as ClientCacheEntry<T> | undefined;
  return entry ? entry.data : null;
}

export function setCachedPublicData<T>(key: string, data: T): void {
  memoryCache.set(key, { data, fetchedAt: Date.now() });
}

export function invalidatePublicClientCache(slug?: string): void {
  memoryCache.delete("public:shops");
  if (slug) {
    const normalized = slug.toLowerCase().trim();
    memoryCache.delete(`public:shop:${normalized}`);
    for (const key of memoryCache.keys()) {
      if (key.startsWith(`public:item:${normalized}:`)) {
        memoryCache.delete(key);
      }
    }
    return;
  }

  for (const key of memoryCache.keys()) {
    if (key.startsWith("public:shop:") || key.startsWith("public:item:")) {
      memoryCache.delete(key);
    }
  }
}

async function runDeduplicatedFetch<T>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T> {
  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = fetcher()
    .then((data) => {
      setCachedPublicData(key, data);
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * Stale-while-revalidate + in-flight request deduplication for PUBLIC routes only.
 * Returns cached data immediately if present and refreshes stale data in background.
 */
export async function fetchPublicSWR<T>(
  key: string,
  fetcher: () => Promise<T>,
  onBackgroundUpdate?: (freshData: T) => void,
  freshMs = DEFAULT_FRESH_MS
): Promise<T> {
  const cached = memoryCache.get(key) as ClientCacheEntry<T> | undefined;
  if (cached) {
    const isStale = Date.now() - cached.fetchedAt > freshMs;
    if (isStale) {
      void runDeduplicatedFetch(key, fetcher)
        .then((freshData) => {
          onBackgroundUpdate?.(freshData);
        })
        .catch(() => undefined);
    }
    return cached.data;
  }

  return runDeduplicatedFetch(key, fetcher);
}
