import { createSignInErrors } from '@flavorview/auth/sign-in-error';
import { AUTH_MESSAGES } from './constants';

export const signInErrors = createSignInErrors({
  invalidCredentials: AUTH_MESSAGES.INVALID_CREDENTIALS,
  toForbiddenMessage: () => AUTH_MESSAGES.FORBIDDEN,
});

export const { toSignInActionError, createSignInFailedError } = signInErrors;
