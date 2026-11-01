import { FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';
import { defineMiddleware } from 'astro:middleware';
import { buildForwardedClient, runForClient } from '@flavorview/utils/forwarded-client';
import { createAuthMiddleware } from '@flavorview/auth/auth-middleware';
import { ADMIN_TITLE } from './lib/auth/constants';
import { consumeFlash } from './lib/flash';
import { resolveRequestSession } from './lib/auth/resolve-request-session';
import { readSessionTokens } from './lib/auth/session-cookies';
import { isBffPath, toBffAuthResponse } from '@flavorview/utils/bff/bff-response';

const authMiddleware = createAuthMiddleware({
  resolveRequestSession,
  readSessionTokens,
  appTitle: ADMIN_TITLE,
  onAllowed: (context, user) => {
    context.locals.user = user;
    // Only a GET shows it: a POST is an action that is about to redirect and sets the flash itself
    if (context.request.method === 'GET') context.locals.flash = consumeFlash(context.cookies);
  },
});

// Same owner-session rule for pages and the BFF routes; a BFF fetch gets 401 / 403 instead of a login redirect
// Every API call made for this request (session check, page data, actions, photo relay) carries the user's IP
export const onRequest = defineMiddleware((context, next) =>
  runForClient(buildForwardedClient(() => context.clientAddress, FLAVORVIEW_INTERNAL_SECRET), async () => {
    // createAuthMiddleware always answers with a Response (a redirect, an error page or the page itself)
    const response = (await authMiddleware(context, next)) as Response;
    return isBffPath(context.url.pathname) ? toBffAuthResponse(response) : response;
  }),
);
