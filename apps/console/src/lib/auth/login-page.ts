import { isInputError, type ActionError } from 'astro:actions';
import { readFormPost } from '../forms/read-form-post';
import { AUTH_MESSAGES, FORBIDDEN_LOGIN_ERROR, LOGIN_ERROR_PARAM, NEXT_PARAM } from './constants';
import { toSafeNextPath } from './safe-next-path';

type SignInSubmission = { email: string; next: string | null; isMalformed: boolean };

type LoginAlertSources = { signInError?: ActionError; signOutError?: ActionError; url: URL; isMalformed?: boolean };

const readTextField = (formData: FormData, name: string): string | null => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : null;
};

// Values typed in a rejected sign in (never the password), so the form keeps them
export const readSignInSubmission = async (request: Request): Promise<SignInSubmission> => {
  const formData = await readFormPost(request);
  if (!formData) return { email: '', next: null, isMalformed: formData === null };
  return { email: readTextField(formData, 'email') ?? '', next: readTextField(formData, NEXT_PARAM), isMalformed: false };
};

export const resolveNextPath = (submittedNext: string | null, url: URL): string =>
  toSafeNextPath(submittedNext ?? url.searchParams.get(NEXT_PARAM));

// Field errors are shown under their field; everything else is the form alert
export const pickLoginAlert = ({ signInError, signOutError, url, isMalformed }: LoginAlertSources): string | undefined => {
  if (isMalformed) return AUTH_MESSAGES.INVALID_REQUEST;
  if (signInError && !isInputError(signInError)) return signInError.message;
  if (signOutError) return signOutError.message;
  if (url.searchParams.get(LOGIN_ERROR_PARAM) === FORBIDDEN_LOGIN_ERROR) return AUTH_MESSAGES.FORBIDDEN;
  return undefined;
};
