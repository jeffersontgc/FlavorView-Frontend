import type { AstroCookies, AstroCookieSetOptions } from 'astro';
import { describe, expect, it } from 'vitest';
import { createFlash } from './flash';

const COOKIE_NAME = 'fv_test_flash';
const MESSAGES = { saved: 'Cambios guardados', removed: 'Plato eliminado' } as const;

// In-memory stand-in: Astro only exports AstroCookies as a type
const createCookieJar = (initial: Record<string, string> = {}) => {
  const store = new Map<string, { value: string; options?: AstroCookieSetOptions }>(
    Object.entries(initial).map(([name, value]) => [name, { value }]),
  );
  const cookies = {
    get: (name: string) => (store.has(name) ? { value: store.get(name)?.value } : undefined),
    set: (name: string, value: string, options?: AstroCookieSetOptions) => store.set(name, { value, options }),
    delete: (name: string) => store.delete(name),
  } as unknown as AstroCookies;
  return { store, cookies };
};

const flash = createFlash({ cookieName: COOKIE_NAME, messages: MESSAGES, isSecure: true });

describe('createFlash', () => {
  it('stores only the key, in a short-lived, httpOnly, strict cookie', () => {
    const { store, cookies } = createCookieJar();

    flash.setFlash(cookies, 'saved');

    expect(store.get(COOKIE_NAME)).toEqual({
      value: 'saved',
      options: { httpOnly: true, sameSite: 'strict', secure: true, path: '/', maxAge: 60 },
    });
  });

  it('shows the message once and clears the cookie', () => {
    const { store, cookies } = createCookieJar({ [COOKIE_NAME]: 'removed' });

    expect(flash.consumeFlash(cookies)).toBe('Plato eliminado');
    expect(store.has(COOKIE_NAME)).toBe(false);
    expect(flash.consumeFlash(cookies)).toBeUndefined();
  });

  it('ignores and clears a tampered key instead of echoing it', () => {
    const { store, cookies } = createCookieJar({ [COOKIE_NAME]: '<script>alert(1)</script>' });

    expect(flash.consumeFlash(cookies)).toBeUndefined();
    expect(store.has(COOKIE_NAME)).toBe(false);
  });

  it('does not treat inherited object keys as messages', () => {
    const { cookies } = createCookieJar({ [COOKIE_NAME]: 'toString' });

    expect(flash.consumeFlash(cookies)).toBeUndefined();
  });

  it('says nothing without a cookie', () => {
    expect(flash.consumeFlash(createCookieJar().cookies)).toBeUndefined();
  });
});
