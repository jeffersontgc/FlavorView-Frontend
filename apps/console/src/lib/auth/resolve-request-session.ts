import { createRequestSessionResolver } from '@flavorview/auth/request-session';
import { sessionApi } from './session-api';
import { sessionCookies } from './session-cookies';
import { resolveConsoleSession } from './session-guard';

// Resolves the session of the current request and keeps the console cookies in step with the decision
export const resolveRequestSession = createRequestSessionResolver({
  sessionCookies,
  sessionApi,
  resolveSession: resolveConsoleSession,
});
