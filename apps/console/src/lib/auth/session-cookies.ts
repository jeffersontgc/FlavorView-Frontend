import { createSessionCookies } from '@flavorview/auth/session-cookies';
import { CONSOLE_COOKIES } from './constants';

export const sessionCookies = createSessionCookies(CONSOLE_COOKIES, { isSecure: import.meta.env.PROD });

export const { readSessionTokens, writeSessionTokens, clearSessionTokens } = sessionCookies;
