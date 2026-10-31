import { createSignInErrors } from '@flavorview/auth/sign-in-error';
import { API_BLOCK_MESSAGES, AUTH_MESSAGES } from './constants';

const BLOCKED_ACCOUNT_COPY: Record<string, string> = {
  [API_BLOCK_MESSAGES.ACCOUNT_INACTIVE]: AUTH_MESSAGES.ACCOUNT_INACTIVE,
  [API_BLOCK_MESSAGES.RESTAURANT_INACTIVE]: AUTH_MESSAGES.RESTAURANT_INACTIVE,
};

// The API says why a valid account cannot sign in; any other refusal gets the generic copy
const toForbiddenMessage = (apiMessage: string): string => BLOCKED_ACCOUNT_COPY[apiMessage] ?? AUTH_MESSAGES.FORBIDDEN;

export const signInErrors = createSignInErrors({
  invalidCredentials: AUTH_MESSAGES.INVALID_CREDENTIALS,
  toForbiddenMessage,
});
