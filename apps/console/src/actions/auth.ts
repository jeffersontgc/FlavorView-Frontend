import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { SignInDocument } from '../../graphql/generated/graphql';
import { callApi } from '../lib/api';
import { API_COOKIES, AUTH_MESSAGES, NEXT_PATH_MAX_LENGTH, PASSWORD_MAX_LENGTH } from '../lib/auth/constants';
import { toSafeNextPath } from '../lib/auth/safe-next-path';
import { sessionApi } from '../lib/auth/session-api';
import { clearSessionTokens, findApiCookie, readSessionTokens, writeSessionTokens } from '../lib/auth/session-cookies';
import { closeApiSession, resolveConsoleSession } from '../lib/auth/session-guard';
import { createSignInFailedError, toSignInActionError } from '../lib/auth/sign-in-error';

const signInInput = z.object({
  email: z.email({ error: AUTH_MESSAGES.INVALID_EMAIL }),
  password: z
    .string({ error: AUTH_MESSAGES.MISSING_PASSWORD })
    .min(1, { error: AUTH_MESSAGES.MISSING_PASSWORD })
    .max(PASSWORD_MAX_LENGTH, { error: AUTH_MESSAGES.PASSWORD_TOO_LONG }),
  next: z.string().max(NEXT_PATH_MAX_LENGTH).optional(),
});

const signInToApi = async (email: string, password: string): Promise<string[]> => {
  try {
    const { setCookies } = await callApi(SignInDocument, { args: { email, password } });
    return setCookies;
  } catch (error) {
    throw toSignInActionError(error);
  }
};

export const auth = {
  signIn: defineAction({
    accept: 'form',
    input: signInInput,
    handler: async ({ email, password, next }, context) => {
      const setCookies = await signInToApi(email, password);
      const accessToken = findApiCookie(setCookies, API_COOKIES.ACCESS_TOKEN)?.value;
      if (!accessToken) throw createSignInFailedError();

      // The role comes from `me`, never from the signIn payload: same rule as every protected request
      const decision = await resolveConsoleSession({ accessToken }, sessionApi).catch((error: unknown) => {
        throw toSignInActionError(error);
      });
      if (decision.kind === 'forbidden') throw new ActionError({ code: 'FORBIDDEN', message: AUTH_MESSAGES.FORBIDDEN });
      if (decision.kind === 'login') throw createSignInFailedError();

      writeSessionTokens(context.cookies, setCookies);
      return { next: toSafeNextPath(next ?? null) };
    },
  }),
  signOut: defineAction({
    accept: 'form',
    handler: async (_input, context) => {
      const tokens = readSessionTokens(context.cookies);
      clearSessionTokens(context.cookies);
      try {
        await closeApiSession(tokens, sessionApi);
      } catch {
        throw new ActionError({ code: 'SERVICE_UNAVAILABLE', message: AUTH_MESSAGES.SIGN_OUT_FAILED });
      }
    },
  }),
};
