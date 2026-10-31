import type { AstroCookies, AstroCookieSetOptions } from 'astro';
import { parseSetCookie, type SetCookie } from 'cookie';
import { API_COOKIES, COOKIE_PATH } from './constants';

export type SessionTokens = { accessToken?: string; refreshToken?: string };

// Names of the httpOnly cookies an app keeps the API tokens in (each app has its own)
export type SessionCookieNames = { ACCESS_TOKEN: string; REFRESH_TOKEN: string };

export type SessionCookies = {
  readSessionTokens: (cookies: AstroCookies) => SessionTokens;
  writeSessionTokens: (cookies: AstroCookies, setCookies: string[]) => void;
  clearSessionTokens: (cookies: AstroCookies) => void;
};

type ApiCookie = { value: string; expires?: Date };

const MILLISECONDS_PER_SECOND = 1000;

// Max-Age wins over Expires, as in browsers (RFC 6265 §5.3)
const resolveExpiry = ({ maxAge, expires }: SetCookie): Date | undefined =>
  maxAge === undefined ? expires : new Date(Date.now() + maxAge * MILLISECONDS_PER_SECOND);

const isExpired = (expires?: Date): boolean => expires !== undefined && expires.getTime() <= Date.now();

export const findApiCookie = (setCookies: string[], name: string): ApiCookie | undefined => {
  const parsed = setCookies.map((header) => parseSetCookie(header)).find((cookie) => cookie.name === name);
  return parsed ? { value: parsed.value ?? '', expires: resolveExpiry(parsed) } : undefined;
};

// `isSecure` comes from the app (import.meta.env.PROD): the cookies stay usable over plain http in development
export const createSessionCookies = (names: SessionCookieNames, { isSecure }: { isSecure: boolean }): SessionCookies => {
  const appCookieByApiCookie = [
    [API_COOKIES.ACCESS_TOKEN, names.ACCESS_TOKEN],
    [API_COOKIES.REFRESH_TOKEN, names.REFRESH_TOKEN],
  ] as const;
  const sessionCookieOptions: AstroCookieSetOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecure,
    path: COOKIE_PATH,
  };

  const readSessionTokens = (cookies: AstroCookies): SessionTokens => {
    const accessToken = cookies.get(names.ACCESS_TOKEN)?.value;
    const refreshToken = cookies.get(names.REFRESH_TOKEN)?.value;
    return {
      ...(accessToken ? { accessToken } : {}),
      ...(refreshToken ? { refreshToken } : {}),
    };
  };

  const writeSessionTokens = (cookies: AstroCookies, setCookies: string[]): void => {
    for (const [apiName, appName] of appCookieByApiCookie) {
      const apiCookie = findApiCookie(setCookies, apiName);
      if (!apiCookie) continue;
      if (!apiCookie.value || isExpired(apiCookie.expires)) {
        cookies.delete(appName, { path: COOKIE_PATH });
        continue;
      }
      cookies.set(appName, apiCookie.value, { ...sessionCookieOptions, expires: apiCookie.expires });
    }
  };

  const clearSessionTokens = (cookies: AstroCookies): void => {
    for (const name of [names.ACCESS_TOKEN, names.REFRESH_TOKEN]) cookies.delete(name, { path: COOKIE_PATH });
  };

  return { readSessionTokens, writeSessionTokens, clearSessionTokens };
};
