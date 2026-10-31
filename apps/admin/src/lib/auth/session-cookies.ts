import { createSessionCookies } from '@flavorview/auth/session-cookies';
import { ADMIN_COOKIES } from './constants';

export const sessionCookies = createSessionCookies(ADMIN_COOKIES, { isSecure: import.meta.env.PROD });

export const { readSessionTokens } = sessionCookies;
