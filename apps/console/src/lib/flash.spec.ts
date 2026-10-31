import { describe, expect, it } from 'vitest';
import { createCookieJar } from './auth/cookie-jar.test-helper';
import { consumeFlash, FLASH_COOKIE, FLASH_MESSAGES, setFlash } from './flash';

describe('console flash', () => {
  it('stores the key in a short-lived, httpOnly, strict cookie', () => {
    const { store, cookies } = createCookieJar();

    setFlash(cookies, 'restaurantCreated');

    expect(store.get(FLASH_COOKIE)).toMatchObject({
      value: 'restaurantCreated',
      options: { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 60 },
    });
  });

  it('returns the copy once and deletes the cookie', () => {
    const { store, cookies } = createCookieJar({ [FLASH_COOKIE]: 'ownerDeactivated' });

    expect(consumeFlash(cookies)).toBe(FLASH_MESSAGES.ownerDeactivated);
    expect(store.has(FLASH_COOKIE)).toBe(false);
  });

  it.each(['unknown', '__proto__', 'toString'])('returns nothing for "%s" and still deletes the cookie', (key) => {
    const { store, cookies } = createCookieJar({ [FLASH_COOKIE]: key });

    expect(consumeFlash(cookies)).toBeUndefined();
    expect(store.has(FLASH_COOKIE)).toBe(false);
  });

  it('returns nothing without a cookie', () => {
    expect(consumeFlash(createCookieJar().cookies)).toBeUndefined();
  });
});
