import type { AstroCookies, AstroCookieSetOptions } from 'astro';
import { parseSetCookie, type SetCookie } from 'cookie';
import { API_COOKIES, CONSOLE_COOKIES } from './constants';

export type SessionTokens = { accessToken?: string; refreshToken?: string };

type ApiCookie = { value: string; expires?: Date };

const MILLISECONDS_PER_SECOND = 1000;
const COOKIE_PATH = '/';

const CONSOLE_COOKIE_BY_API_COOKIE = [
  [API_COOKIES.ACCESS_TOKEN, CONSOLE_COOKIES.ACCESS_TOKEN],
  [API_COOKIES.REFRESH_TOKEN, CONSOLE_COOKIES.REFRESH_TOKEN],
] as const;

const SESSION_COOKIE_OPTIONS: AstroCookieSetOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: import.meta.env.PROD,
  path: COOKIE_PATH,
};

// Max-Age wins over Expires, as in browsers (RFC 6265 §5.3)
const resolveExpiry = ({ maxAge, expires }: SetCookie): Date | undefined =>
  maxAge === undefined ? expires : new Date(Date.now() + maxAge * MILLISECONDS_PER_SECOND);

const isExpired = (expires?: Date): boolean => expires !== undefined && expires.getTime() <= Date.now();

export const findApiCookie = (setCookies: string[], name: string): ApiCookie | undefined => {
  const parsed = setCookies.map((header) => parseSetCookie(header)).find((cookie) => cookie.name === name);
  return parsed ? { value: parsed.value ?? '', expires: resolveExpiry(parsed) } : undefined;
};

export const readSessionTokens = (cookies: AstroCookies): SessionTokens => {
  const accessToken = cookies.get(CONSOLE_COOKIES.ACCESS_TOKEN)?.value;
  const refreshToken = cookies.get(CONSOLE_COOKIES.REFRESH_TOKEN)?.value;
  return {
    ...(accessToken ? { accessToken } : {}),
    ...(refreshToken ? { refreshToken } : {}),
  };
};

export const writeSessionTokens = (cookies: AstroCookies, setCookies: string[]): void => {
  for (const [apiName, consoleName] of CONSOLE_COOKIE_BY_API_COOKIE) {
    const apiCookie = findApiCookie(setCookies, apiName);
    if (!apiCookie) continue;
    if (!apiCookie.value || isExpired(apiCookie.expires)) {
      cookies.delete(consoleName, { path: COOKIE_PATH });
      continue;
    }
    cookies.set(consoleName, apiCookie.value, { ...SESSION_COOKIE_OPTIONS, expires: apiCookie.expires });
  }
};

export const clearSessionTokens = (cookies: AstroCookies): void => {
  for (const name of Object.values(CONSOLE_COOKIES)) cookies.delete(name, { path: COOKIE_PATH });
};
