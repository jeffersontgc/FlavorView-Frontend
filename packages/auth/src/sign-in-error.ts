import { ActionError } from 'astro:actions';
import { ApiError } from '@flavorview/utils/api-error';
import { SHARED_AUTH_MESSAGES } from './constants';

export type SignInErrorCopy = {
  invalidCredentials: string;
  // The API answers FORBIDDEN for accounts that cannot sign in; its message tells why
  toForbiddenMessage: (apiMessage: string) => string;
};

export type SignInErrors = {
  createSignInFailedError: () => ActionError;
  toSignInActionError: (error: unknown) => ActionError;
};

// The API does not tag its throttler error with a code yet (it arrives as INTERNAL_SERVER_ERROR);
// until it does, its message is the only signal of a rate limit
const THROTTLED_MESSAGE_FRAGMENT = 'Too Many Requests';

const isRateLimited = (error: ApiError): boolean =>
  error.code === 'TOO_MANY_REQUESTS' || error.message.includes(THROTTLED_MESSAGE_FRAGMENT);

export const createSignInErrors = ({ invalidCredentials, toForbiddenMessage }: SignInErrorCopy): SignInErrors => {
  const createSignInFailedError = (): ActionError =>
    new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: SHARED_AUTH_MESSAGES.SIGN_IN_FAILED });

  // Translates an API failure during sign in into the message the login form shows
  const toSignInActionError = (error: unknown): ActionError => {
    if (!(error instanceof ApiError)) return createSignInFailedError();
    if (isRateLimited(error)) {
      return new ActionError({ code: 'TOO_MANY_REQUESTS', message: SHARED_AUTH_MESSAGES.TOO_MANY_ATTEMPTS });
    }

    switch (error.code) {
      case 'UNAUTHENTICATED':
        return new ActionError({ code: 'UNAUTHORIZED', message: invalidCredentials });
      case 'FORBIDDEN':
        return new ActionError({ code: 'FORBIDDEN', message: toForbiddenMessage(error.message) });
      case 'NETWORK_ERROR':
        return new ActionError({ code: 'SERVICE_UNAVAILABLE', message: error.message });
      default:
        return createSignInFailedError();
    }
  };

  return { createSignInFailedError, toSignInActionError };
};
