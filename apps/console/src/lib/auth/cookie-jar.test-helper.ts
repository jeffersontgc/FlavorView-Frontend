import type { AstroCookies, AstroCookieSetOptions } from 'astro';

type StoredCookie = { value: string; options?: AstroCookieSetOptions };

// In-memory stand-in for tests: Astro only exports AstroCookies as a type
export const createCookieJar = (initial: Record<string, string> = {}) => {
  const store = new Map<string, StoredCookie>(Object.entries(initial).map(([name, value]) => [name, { value }]));
  const jar = {
    get: (name: string) => {
      const stored = store.get(name);
      return stored ? { value: stored.value } : undefined;
    },
    set: (name: string, value: string, options?: AstroCookieSetOptions) => {
      store.set(name, { value, options });
    },
    delete: (name: string) => {
      store.delete(name);
    },
  };
  return { store, cookies: jar as unknown as AstroCookies };
};
