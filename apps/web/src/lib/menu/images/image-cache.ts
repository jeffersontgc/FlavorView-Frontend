// In-memory cache of the image endpoint: least recently used entries go first once the byte budget is spent, and
// entries expire, so an image replaced at the same URL shows up again. Concurrent requests for the same key share one
// computation (a menu asks for the same photo at several widths at once).

export type ByteCache<Value> = {
  getOrCreate: (key: string, create: () => Promise<Value>) => Promise<Value>;
};

type CacheEntry<Value> = { value: Value; sizeBytes: number; expiresAt: number };

export type ByteCacheOptions<Value> = {
  maxBytes: number;
  ttlMs: number;
  sizeOf: (value: Value) => number;
  // Failed results are shared with the requests in flight, but not kept
  shouldKeep: (value: Value) => boolean;
  now?: () => number;
};

export const createByteCache = <Value>({ maxBytes, ttlMs, sizeOf, shouldKeep, now = Date.now }: ByteCacheOptions<Value>): ByteCache<Value> => {
  const entries = new Map<string, CacheEntry<Value>>();
  const inFlight = new Map<string, Promise<Value>>();
  let totalBytes = 0;

  const remove = (key: string): void => {
    const entry = entries.get(key);
    if (!entry) return;
    entries.delete(key);
    totalBytes -= entry.sizeBytes;
  };

  const read = (key: string): Value | undefined => {
    const entry = entries.get(key);
    if (!entry) return undefined;
    remove(key);
    if (entry.expiresAt <= now()) return undefined;
    // Re-inserted: Map order is the recency order
    entries.set(key, entry);
    totalBytes += entry.sizeBytes;
    return entry.value;
  };

  const write = (key: string, value: Value): void => {
    const sizeBytes = sizeOf(value);
    if (!shouldKeep(value) || sizeBytes > maxBytes) return;
    remove(key);
    entries.set(key, { value, sizeBytes, expiresAt: now() + ttlMs });
    totalBytes += sizeBytes;
    for (const oldestKey of entries.keys()) {
      if (totalBytes <= maxBytes) break;
      remove(oldestKey);
    }
  };

  const getOrCreate = (key: string, create: () => Promise<Value>): Promise<Value> => {
    const cached = read(key);
    if (cached !== undefined) return Promise.resolve(cached);
    const pending = inFlight.get(key);
    if (pending) return pending;
    const created = create()
      .then((value) => {
        write(key, value);
        return value;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, created);
    return created;
  };

  return { getOrCreate };
};
