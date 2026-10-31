import { isInputError, type ActionError } from 'astro:actions';
import { AUTH_MESSAGES, FORBIDDEN_LOGIN_ERROR, LOGIN_ERROR_PARAM, NEXT_PARAM } from './constants';
import { toSafeNextPath } from './safe-next-path';

type SignInSubmission = { email: string; next: string | null };

type LoginAlertSources = { signInError?: ActionError; signOutError?: ActionError; url: URL };

const FORM_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data'];

const readTextField = (formData: FormData, name: string): string | null => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : null;
};

const isFormPost = (request: Request): boolean =>
  request.method === 'POST' && FORM_CONTENT_TYPES.some((type) => request.headers.get('content-type')?.startsWith(type));

// Values typed in a rejected sign in (never the password), so the form keeps them
export const readSignInSubmission = async (request: Request): Promise<SignInSubmission> => {
  if (!isFormPost(request)) return { email: '', next: null };
  const formData = await request.formData();
  return { email: readTextField(formData, 'email') ?? '', next: readTextField(formData, NEXT_PARAM) };
};

export const resolveNextPath = (submittedNext: string | null, url: URL): string =>
  toSafeNextPath(submittedNext ?? url.searchParams.get(NEXT_PARAM));

// Field errors are shown under their field; everything else is the form alert
export const pickLoginAlert = ({ signInError, signOutError, url }: LoginAlertSources): string | undefined => {
  if (signInError && !isInputError(signInError)) return signInError.message;
  if (signOutError) return signOutError.message;
  if (url.searchParams.get(LOGIN_ERROR_PARAM) === FORBIDDEN_LOGIN_ERROR) return AUTH_MESSAGES.FORBIDDEN;
  return undefined;
};
