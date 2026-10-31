import type { APIContext, MiddlewareNext } from 'astro';
import { defineMiddleware } from 'astro:middleware';
import {
  FORBIDDEN_LOGIN_ERROR,
  HOME_PATH,
  LOGIN_ERROR_PARAM,
  LOGIN_PATH,
  NEXT_PARAM,
  NO_STORE,
} from './lib/auth/constants';
import { consumeFlash } from './lib/flash';
import { resolveRequestSession } from './lib/auth/resolve-request-session';
import { readSessionTokens } from './lib/auth/session-cookies';
import { buildSessionErrorResponse } from './lib/auth/session-error-response';

const TRAILING_SLASHES = /\/+$/;
const FORBIDDEN_LOGIN_PATH = `${LOGIN_PATH}?${new URLSearchParams({ [LOGIN_ERROR_PARAM]: FORBIDDEN_LOGIN_ERROR })}`;

// Deny by default: only the exact login route is public. Static assets never reach the middleware.
const isPublicPath = (pathname: string): boolean => pathname.replace(TRAILING_SLASHES, '') === LOGIN_PATH;

const buildLoginRedirectPath = ({ pathname, search }: URL): string =>
  `${LOGIN_PATH}?${new URLSearchParams({ [NEXT_PARAM]: `${pathname}${search}` })}`;

const withNoStore = (response: Response): Response => {
  response.headers.set('Cache-Control', NO_STORE);
  return response;
};

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const handleLoginRoute = async (context: APIContext, next: MiddlewareNext): Promise<Response> => {
  const { accessToken, refreshToken } = readSessionTokens(context.cookies);
  // Only a plain visit is redirected: POSTs to /login carry the sign in / sign out actions
  if (context.request.method === 'GET' && (accessToken || refreshToken)) {
    try {
      const decision = await resolveRequestSession(context.cookies);
      if (decision.kind === 'allow') return withNoStore(context.redirect(HOME_PATH));
    } catch (error) {
      // The API cannot confirm the session: showing the login form is the safe fallback
      context.logger.warn(`Session check failed on ${LOGIN_PATH}: ${describeError(error)}`);
    }
  }
  return withNoStore(await next());
};

const handleProtectedRoute = async (context: APIContext, next: MiddlewareNext): Promise<Response> => {
  try {
    const decision = await resolveRequestSession(context.cookies);
    if (decision.kind === 'login') return withNoStore(context.redirect(buildLoginRedirectPath(context.url)));
    if (decision.kind === 'forbidden') return withNoStore(context.redirect(FORBIDDEN_LOGIN_PATH));
    context.locals.user = decision.user;
    // Only a GET shows it: a POST is an action that is about to redirect and sets the flash itself
    if (context.request.method === 'GET') context.locals.flash = consumeFlash(context.cookies);
  } catch (error) {
    context.logger.error(`Session check failed: ${describeError(error)}`);
    return buildSessionErrorResponse();
  }
  return withNoStore(await next());
};

export const onRequest = defineMiddleware((context, next) =>
  isPublicPath(context.url.pathname) ? handleLoginRoute(context, next) : handleProtectedRoute(context, next),
);
