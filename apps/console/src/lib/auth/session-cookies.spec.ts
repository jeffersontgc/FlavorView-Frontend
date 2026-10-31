import { describe, expect, it } from 'vitest';
import { clearSessionTokens, readSessionTokens, writeSessionTokens } from './session-cookies';
import { createCookieJar } from './cookie-jar.test-helper';

describe('session cookies', () => {
  it('stores the API tokens with the expiry the API sent', () => {
    const { store, cookies } = createCookieJar();

    writeSessionTokens(cookies, [
      'access_token=abc.def; Path=/; Expires=Fri, 31 Oct 2036 12:15:00 GMT; HttpOnly; SameSite=Lax',
      'refresh_token=r%2Bt; Path=/; Expires=Fri, 07 Nov 2036 12:00:00 GMT; HttpOnly; SameSite=Lax',
    ]);

    expect(store.get('fv_console_at')).toEqual({
      value: 'abc.def',
      options: {
        httpOnly: true,
        sameSite: 'strict',
        secure: false,
        path: '/',
        expires: new Date('2036-10-31T12:15:00Z'),
      },
    });
    expect(store.get('fv_console_rt')?.value).toBe('r+t');
    expect(store.get('fv_console_rt')?.options?.expires).toEqual(new Date('2036-11-07T12:00:00Z'));
  });

  it('prefers Max-Age over Expires', () => {
    const { store, cookies } = createCookieJar();
    const before = Date.now();

    writeSessionTokens(cookies, ['access_token=abc; Max-Age=900; Expires=Thu, 01 Jan 2037 00:00:00 GMT']);

    const expires = store.get('fv_console_at')?.options?.expires?.getTime() ?? 0;
    expect(expires).toBeGreaterThanOrEqual(before + 900_000);
    expect(expires).toBeLessThan(before + 905_000);
  });

  it('removes a console cookie the API clears', () => {
    const { store, cookies } = createCookieJar({ fv_console_at: 'old' });

    writeSessionTokens(cookies, ['access_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT']);

    expect(store.has('fv_console_at')).toBe(false);
  });

  it('ignores unrelated cookies', () => {
    const { store, cookies } = createCookieJar();

    writeSessionTokens(cookies, ['tracking=1; Path=/']);

    expect(store.size).toBe(0);
  });

  it('reads and clears the console tokens', () => {
    const { store, cookies } = createCookieJar({ fv_console_at: 'access', fv_console_rt: 'refresh' });

    expect(readSessionTokens(cookies)).toEqual({ accessToken: 'access', refreshToken: 'refresh' });
    clearSessionTokens(cookies);
    expect(store.size).toBe(0);
    expect(readSessionTokens(cookies)).toEqual({});
  });
});
