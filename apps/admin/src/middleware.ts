import { defineMiddleware } from 'astro:middleware';
import { createAuthMiddleware } from '@flavorview/auth/auth-middleware';
import { ADMIN_TITLE } from './lib/auth/constants';
import { consumeFlash } from './lib/flash';
import { resolveRequestSession } from './lib/auth/resolve-request-session';
import { readSessionTokens } from './lib/auth/session-cookies';

export const onRequest = defineMiddleware(
  createAuthMiddleware({
    resolveRequestSession,
    readSessionTokens,
    appTitle: ADMIN_TITLE,
    onAllowed: (context, user) => {
      context.locals.user = user;
      // Only a GET shows it: a POST is an action that is about to redirect and sets the flash itself
      if (context.request.method === 'GET') context.locals.flash = consumeFlash(context.cookies);
    },
  }),
);
