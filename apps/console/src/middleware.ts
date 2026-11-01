import { FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';
import { defineMiddleware } from 'astro:middleware';
import { buildForwardedClient, runForClient } from '@flavorview/utils/forwarded-client';
import { createAuthMiddleware } from '@flavorview/auth/auth-middleware';
import { isBffPath, toBffAuthResponse } from '@flavorview/utils/bff/bff-response';
import { CONSOLE_TITLE } from './lib/auth/constants';
import { resolveRequestSession } from './lib/auth/resolve-request-session';
import { readSessionTokens } from './lib/auth/session-cookies';
import { consumeFlash } from './lib/flash';

const authMiddleware = defineMiddleware(
  createAuthMiddleware({
    resolveRequestSession,
    readSessionTokens,
    appTitle: CONSOLE_TITLE,
    onAllowed: (context, user) => {
      context.locals.user = user;
      // Only a GET shows it: a POST is an action that is about to redirect and sets the flash itself
      if (context.request.method === 'GET') context.locals.flash = consumeFlash(context.cookies);
    },
  }),
);

// Every API call made for this request (session check, page data, actions, image uploads) carries the user's IP;
// a BFF fetch (the image upload) gets 401 / 403 instead of a login redirect
export const onRequest = defineMiddleware((context, next) =>
  runForClient(buildForwardedClient(() => context.clientAddress, FLAVORVIEW_INTERNAL_SECRET), async () => {
    const response = (await authMiddleware(context, next)) as Response;
    return isBffPath(context.url.pathname) ? toBffAuthResponse(response) : response;
  }),
);
