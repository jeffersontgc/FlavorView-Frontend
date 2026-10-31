import type { AstroCookies } from 'astro';
import type { SessionCookies, SessionTokens } from './session-cookies';
import type { SessionDecision, SessionDeps, SessionUser } from './session-guard';

export type RequestSessionResolver<TUser extends SessionUser> = (cookies: AstroCookies) => Promise<SessionDecision<TUser>>;

type RequestSessionConfig<TUser extends SessionUser> = {
  sessionCookies: SessionCookies;
  sessionApi: SessionDeps<TUser>;
  // The app's guard: `resolveSession` bound to the role it accepts
  resolveSession: (tokens: SessionTokens, deps: SessionDeps<TUser>) => Promise<SessionDecision<TUser>>;
};

// Resolves the session of the current request and keeps the app cookies in step with the decision
export const createRequestSessionResolver =
  <TUser extends SessionUser>({
    sessionCookies,
    sessionApi,
    resolveSession,
  }: RequestSessionConfig<TUser>): RequestSessionResolver<TUser> =>
  async (cookies) => {
    const decision = await resolveSession(sessionCookies.readSessionTokens(cookies), sessionApi);
    if (decision.kind !== 'allow') {
      sessionCookies.clearSessionTokens(cookies);
    } else if (decision.setCookies) {
      sessionCookies.writeSessionTokens(cookies, decision.setCookies);
    }
    return decision;
  };
