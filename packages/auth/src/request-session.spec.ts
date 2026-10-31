import type { AstroCookies } from 'astro';
import { describe, expect, it, vi } from 'vitest';
import { createRequestSessionResolver } from './request-session';
import type { SessionCookies } from './session-cookies';
import type { SessionDecision, SessionDeps } from './session-guard';

type TestUser = { role: { value: string } | null };

const OWNER: TestUser = { role: { value: 'OWNER' } };
const COOKIES = {} as AstroCookies;
const SET_COOKIES = ['access_token=a; Path=/'];

const createSessionCookies = () => ({
  readSessionTokens: vi.fn<SessionCookies['readSessionTokens']>().mockReturnValue({ accessToken: 'access', refreshToken: 'refresh' }),
  writeSessionTokens: vi.fn<SessionCookies['writeSessionTokens']>(),
  clearSessionTokens: vi.fn<SessionCookies['clearSessionTokens']>(),
});

const SESSION_API: SessionDeps<TestUser> = {
  fetchMe: async () => OWNER,
  refresh: async () => ({ setCookies: [] }),
  signOut: async () => undefined,
};

const resolverReturning = (decision: SessionDecision<TestUser>) => {
  const sessionCookies = createSessionCookies();
  const resolveSession = vi.fn(async () => decision);
  return { sessionCookies, resolve: createRequestSessionResolver({ sessionCookies, sessionApi: SESSION_API, resolveSession }), resolveSession };
};

describe('createRequestSessionResolver', () => {
  it('passes the tokens read from the app cookies to the guard', async () => {
    const { resolve, resolveSession } = resolverReturning({ kind: 'allow', user: OWNER });

    await resolve(COOKIES);

    expect(resolveSession).toHaveBeenCalledWith({ accessToken: 'access', refreshToken: 'refresh' }, SESSION_API);
  });

  it('keeps the cookies untouched for an allowed session without a refresh', async () => {
    const { resolve, sessionCookies } = resolverReturning({ kind: 'allow', user: OWNER });

    expect(await resolve(COOKIES)).toEqual({ kind: 'allow', user: OWNER });
    expect(sessionCookies.writeSessionTokens).not.toHaveBeenCalled();
    expect(sessionCookies.clearSessionTokens).not.toHaveBeenCalled();
  });

  it('stores the refreshed tokens', async () => {
    const { resolve, sessionCookies } = resolverReturning({ kind: 'allow', user: OWNER, setCookies: SET_COOKIES });

    await resolve(COOKIES);

    expect(sessionCookies.writeSessionTokens).toHaveBeenCalledWith(COOKIES, SET_COOKIES);
  });

  it.each([
    { kind: 'login', reason: 'expired' } as const,
    { kind: 'login', reason: 'no-session' } as const,
    { kind: 'forbidden' } as const,
  ])('clears the cookies on %o', async (decision) => {
    const { resolve, sessionCookies } = resolverReturning(decision);

    expect(await resolve(COOKIES)).toEqual(decision);
    expect(sessionCookies.clearSessionTokens).toHaveBeenCalledWith(COOKIES);
  });
});
