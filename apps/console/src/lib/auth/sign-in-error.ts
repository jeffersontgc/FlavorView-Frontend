import { ActionError } from 'astro:actions';
import { ApiError } from '@flavorview/utils/api-error';
import { AUTH_MESSAGES } from './constants';

// The API does not tag its throttler error with a code yet (it arrives as INTERNAL_SERVER_ERROR);
// until it does, its message is the only signal of a rate limit
const THROTTLED_MESSAGE_FRAGMENT = 'Too Many Requests';

const isRateLimited = (error: ApiError): boolean =>
  error.code === 'TOO_MANY_REQUESTS' || error.message.includes(THROTTLED_MESSAGE_FRAGMENT);

export const createSignInFailedError = (): ActionError =>
  new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: AUTH_MESSAGES.SIGN_IN_FAILED });

// Translates an API failure during sign in into the message the login form shows
export const toSignInActionError = (error: unknown): ActionError => {
  if (!(error instanceof ApiError)) return createSignInFailedError();
  if (isRateLimited(error)) return new ActionError({ code: 'TOO_MANY_REQUESTS', message: AUTH_MESSAGES.TOO_MANY_ATTEMPTS });

  switch (error.code) {
    case 'UNAUTHENTICATED':
      return new ActionError({ code: 'UNAUTHORIZED', message: AUTH_MESSAGES.INVALID_CREDENTIALS });
    case 'FORBIDDEN':
      return new ActionError({ code: 'FORBIDDEN', message: AUTH_MESSAGES.FORBIDDEN });
    case 'NETWORK_ERROR':
      return new ActionError({ code: 'SERVICE_UNAVAILABLE', message: error.message });
    default:
      return createSignInFailedError();
  }
};
