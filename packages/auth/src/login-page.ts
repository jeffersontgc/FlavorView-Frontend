import { isInputError, type ActionError } from 'astro:actions';
import { FORBIDDEN_LOGIN_ERROR, LOGIN_ERROR_PARAM, NEXT_PARAM, SHARED_AUTH_MESSAGES } from './constants';
import { readFormPost } from './read-form-post';
import { toSafeNextPath } from './safe-next-path';

type SignInSubmission = { email: string; next: string | null; isMalformed: boolean };

type LoginAlertSources = {
  signInError?: ActionError;
  signOutError?: ActionError;
  url: URL;
  isMalformed?: boolean;
  // Shown when the guard sent a session of the wrong role back to the login page
  forbiddenMessage: string;
};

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
export const pickLoginAlert = ({
  signInError,
  signOutError,
  url,
  isMalformed,
  forbiddenMessage,
}: LoginAlertSources): string | undefined => {
  if (isMalformed) return SHARED_AUTH_MESSAGES.INVALID_REQUEST;
  if (signInError && !isInputError(signInError)) return signInError.message;
  if (signOutError) return signOutError.message;
  if (url.searchParams.get(LOGIN_ERROR_PARAM) === FORBIDDEN_LOGIN_ERROR) return forbiddenMessage;
  return undefined;
};
