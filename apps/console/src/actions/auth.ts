import { FLAVORVIEW_API_URL } from 'astro:env/server';
import { createAuthActions } from '@flavorview/auth/auth-actions';
import { SignInDocument } from '../../graphql/generated/graphql';
import { AUTH_MESSAGES } from '../lib/auth/constants';
import { sessionApi } from '../lib/auth/session-api';
import { sessionCookies } from '../lib/auth/session-cookies';
import { resolveConsoleSession } from '../lib/auth/session-guard';
import { signInErrors } from '../lib/auth/sign-in-error';

export const auth = createAuthActions({
  apiUrl: FLAVORVIEW_API_URL,
  signInDocument: SignInDocument,
  sessionApi,
  sessionCookies,
  resolveSession: resolveConsoleSession,
  signInErrors,
  forbiddenMessage: AUTH_MESSAGES.FORBIDDEN,
});
