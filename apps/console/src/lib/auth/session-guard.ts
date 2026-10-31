import { ApiError, type ApiErrorCode } from '@flavorview/utils/api-error';
import type { MeQuery } from '../../../graphql/generated/graphql';
import { API_COOKIES, CONSOLE_ROLE } from './constants';
import { findApiCookie, type SessionTokens } from './session-cookies';

export type MeUser = MeQuery['me'];

export type SessionDecision =
  | { kind: 'allow'; user: MeUser; setCookies?: string[] }
  | { kind: 'login'; reason: 'no-session' | 'expired' }
  | { kind: 'forbidden' };

export type SessionDeps = {
  fetchMe: (accessToken: string) => Promise<MeUser>;
  refresh: (refreshToken: string) => Promise<{ setCookies: string[] }>;
  signOut: (accessToken: string) => Promise<void>;
};

type RefreshedSession = { accessToken: string; setCookies: string[] };

// The API refused the token itself; anything else (network, 5xx) is an outage and must not log the user out
const SESSION_REJECTION_CODES: readonly ApiErrorCode[] = ['UNAUTHENTICATED', 'FORBIDDEN'];

const EXPIRED: SessionDecision = { kind: 'login', reason: 'expired' };

const isSessionRejection = (error: unknown): boolean =>
  error instanceof ApiError && SESSION_REJECTION_CODES.includes(error.code);

const fetchUserOrNull = async (accessToken: string, deps: SessionDeps): Promise<MeUser | null> => {
  try {
    return await deps.fetchMe(accessToken);
  } catch (error) {
    if (isSessionRejection(error)) return null;
    throw error;
  }
};

const refreshOrNull = async (refreshToken: string, deps: SessionDeps): Promise<RefreshedSession | null> => {
  try {
    const { setCookies } = await deps.refresh(refreshToken);
    const accessToken = findApiCookie(setCookies, API_COOKIES.ACCESS_TOKEN)?.value;
    return accessToken ? { accessToken, setCookies } : null;
  } catch (error) {
    if (isSessionRejection(error)) return null;
    throw error;
  }
};

const decideForUser = async (
  user: MeUser,
  accessToken: string,
  deps: SessionDeps,
  setCookies?: string[],
): Promise<SessionDecision> => {
  if (user.role?.value !== CONSOLE_ROLE) {
    // The forbidden outcome must not depend on the API accepting the sign out; its token expires anyway
    await deps.signOut(accessToken).catch(() => undefined);
    return { kind: 'forbidden' };
  }
  return setCookies ? { kind: 'allow', user, setCookies } : { kind: 'allow', user };
};

export const resolveConsoleSession = async (
  { accessToken, refreshToken }: SessionTokens,
  deps: SessionDeps,
): Promise<SessionDecision> => {
  if (!accessToken && !refreshToken) return { kind: 'login', reason: 'no-session' };

  if (accessToken) {
    const user = await fetchUserOrNull(accessToken, deps);
    if (user) return decideForUser(user, accessToken, deps);
  }
  if (!refreshToken) return EXPIRED;

  const refreshed = await refreshOrNull(refreshToken, deps);
  if (!refreshed) return EXPIRED;

  const user = await fetchUserOrNull(refreshed.accessToken, deps);
  if (!user) return EXPIRED;
  return decideForUser(user, refreshed.accessToken, deps, refreshed.setCookies);
};

// Closes the API session, refreshing once when the access token already expired
export const closeApiSession = async ({ accessToken, refreshToken }: SessionTokens, deps: SessionDeps): Promise<void> => {
  if (accessToken) {
    try {
      await deps.signOut(accessToken);
      return;
    } catch (error) {
      if (!isSessionRejection(error)) throw error;
    }
  }
  if (!refreshToken) return;

  const refreshed = await refreshOrNull(refreshToken, deps);
  if (refreshed) await deps.signOut(refreshed.accessToken);
};
