import { ApiError, type ApiErrorCode } from '@flavorview/utils/api-error';
import { API_COOKIES } from './constants';
import { findApiCookie, type SessionTokens } from './session-cookies';

// The only part of `me` the guard reads; each app keeps its own generated user type
export type SessionUser = { role: { value: string } | null };

export type SessionDecision<TUser extends SessionUser> =
  | { kind: 'allow'; user: TUser; setCookies?: string[] }
  | { kind: 'login'; reason: 'no-session' | 'expired' }
  | { kind: 'forbidden' };

export type SessionDeps<TUser extends SessionUser> = {
  fetchMe: (accessToken: string) => Promise<TUser>;
  refresh: (refreshToken: string) => Promise<{ setCookies: string[] }>;
  signOut: (accessToken: string) => Promise<void>;
};

type RefreshedSession = { accessToken: string; setCookies: string[] };

type UserDecisionInput<TUser extends SessionUser> = {
  user: TUser;
  accessToken: string;
  deps: SessionDeps<TUser>;
  allowedRole: string;
  setCookies?: string[];
};

// The API refused the token itself; anything else (network, 5xx) is an outage and must not log the user out
const SESSION_REJECTION_CODES: readonly ApiErrorCode[] = ['UNAUTHENTICATED', 'FORBIDDEN'];

const EXPIRED = { kind: 'login', reason: 'expired' } as const;

const isSessionRejection = (error: unknown): boolean =>
  error instanceof ApiError && SESSION_REJECTION_CODES.includes(error.code);

const fetchUserOrNull = async <TUser extends SessionUser>(
  accessToken: string,
  deps: SessionDeps<TUser>,
): Promise<TUser | null> => {
  try {
    return await deps.fetchMe(accessToken);
  } catch (error) {
    if (isSessionRejection(error)) return null;
    throw error;
  }
};

const refreshOrNull = async <TUser extends SessionUser>(
  refreshToken: string,
  deps: SessionDeps<TUser>,
): Promise<RefreshedSession | null> => {
  try {
    const { setCookies } = await deps.refresh(refreshToken);
    const accessToken = findApiCookie(setCookies, API_COOKIES.ACCESS_TOKEN)?.value;
    return accessToken ? { accessToken, setCookies } : null;
  } catch (error) {
    if (isSessionRejection(error)) return null;
    throw error;
  }
};

const decideForUser = async <TUser extends SessionUser>({
  user,
  accessToken,
  deps,
  allowedRole,
  setCookies,
}: UserDecisionInput<TUser>): Promise<SessionDecision<TUser>> => {
  if (user.role?.value !== allowedRole) {
    // The forbidden outcome must not depend on the API accepting the sign out; its token expires anyway
    await deps.signOut(accessToken).catch(() => undefined);
    return { kind: 'forbidden' };
  }
  return setCookies ? { kind: 'allow', user, setCookies } : { kind: 'allow', user };
};

// Confirms the session through `me` (refreshing once) and allows it only for `allowedRole`
export const resolveSession = async <TUser extends SessionUser>(
  { accessToken, refreshToken }: SessionTokens,
  deps: SessionDeps<TUser>,
  allowedRole: string,
): Promise<SessionDecision<TUser>> => {
  if (!accessToken && !refreshToken) return { kind: 'login', reason: 'no-session' };

  if (accessToken) {
    const user = await fetchUserOrNull(accessToken, deps);
    if (user) return decideForUser({ user, accessToken, deps, allowedRole });
  }
  if (!refreshToken) return EXPIRED;

  const refreshed = await refreshOrNull(refreshToken, deps);
  if (!refreshed) return EXPIRED;

  const user = await fetchUserOrNull(refreshed.accessToken, deps);
  if (!user) return EXPIRED;
  return decideForUser({ user, accessToken: refreshed.accessToken, deps, allowedRole, setCookies: refreshed.setCookies });
};

// Closes the API session, refreshing once when the access token already expired
export const closeApiSession = async <TUser extends SessionUser>(
  { accessToken, refreshToken }: SessionTokens,
  deps: SessionDeps<TUser>,
): Promise<void> => {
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
