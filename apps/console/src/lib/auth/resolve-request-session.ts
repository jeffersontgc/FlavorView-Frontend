import type { AstroCookies } from 'astro';
import { sessionApi } from './session-api';
import { clearSessionTokens, readSessionTokens, writeSessionTokens } from './session-cookies';
import { resolveConsoleSession, type SessionDecision } from './session-guard';

// Resolves the session of the current request and keeps the console cookies in step with the decision
export const resolveRequestSession = async (cookies: AstroCookies): Promise<SessionDecision> => {
  const decision = await resolveConsoleSession(readSessionTokens(cookies), sessionApi);
  if (decision.kind !== 'allow') {
    clearSessionTokens(cookies);
  } else if (decision.setCookies) {
    writeSessionTokens(cookies, decision.setCookies);
  }
  return decision;
};
