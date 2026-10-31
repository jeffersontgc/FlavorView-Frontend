import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { requestGraphQL } from '@flavorview/utils/api-client';
import { API_COOKIES, NEXT_PATH_MAX_LENGTH, PASSWORD_MAX_LENGTH, SHARED_AUTH_MESSAGES } from './constants';
import { toSafeNextPath } from './safe-next-path';
import { findApiCookie, type SessionCookies, type SessionTokens } from './session-cookies';
import { closeApiSession, type SessionDecision, type SessionDeps, type SessionUser } from './session-guard';
import type { SignInErrors } from './sign-in-error';

type SignInVariables = { args: { email: string; password: string } };

type AuthActionsConfig<TUser extends SessionUser> = {
  apiUrl: string;
  signInDocument: TypedDocumentNode<unknown, SignInVariables>;
  sessionApi: SessionDeps<TUser>;
  sessionCookies: SessionCookies;
  // The app's guard: `resolveSession` bound to the role it accepts
  resolveSession: (tokens: SessionTokens, deps: SessionDeps<TUser>) => Promise<SessionDecision<TUser>>;
  signInErrors: SignInErrors;
  // Shown when valid credentials belong to a role this app does not accept
  forbiddenMessage: string;
};

const signInInput = z.object({
  email: z.email({ error: SHARED_AUTH_MESSAGES.INVALID_EMAIL }),
  password: z
    .string({ error: SHARED_AUTH_MESSAGES.MISSING_PASSWORD })
    .min(1, { error: SHARED_AUTH_MESSAGES.MISSING_PASSWORD })
    .max(PASSWORD_MAX_LENGTH, { error: SHARED_AUTH_MESSAGES.PASSWORD_TOO_LONG }),
  next: z.string().max(NEXT_PATH_MAX_LENGTH).optional(),
});

export const createAuthActions = <TUser extends SessionUser>({
  apiUrl,
  signInDocument,
  sessionApi,
  sessionCookies,
  resolveSession,
  signInErrors,
  forbiddenMessage,
}: AuthActionsConfig<TUser>) => {
  const signInToApi = async (email: string, password: string): Promise<string[]> => {
    try {
      const { setCookies } = await requestGraphQL(signInDocument, { args: { email, password } }, { apiUrl });
      return setCookies;
    } catch (error) {
      throw signInErrors.toSignInActionError(error);
    }
  };

  return {
    signIn: defineAction({
      accept: 'form',
      input: signInInput,
      handler: async ({ email, password, next }, context) => {
        const setCookies = await signInToApi(email, password);
        const accessToken = findApiCookie(setCookies, API_COOKIES.ACCESS_TOKEN)?.value;
        if (!accessToken) throw signInErrors.createSignInFailedError();

        // The role comes from `me`, never from the signIn payload: same rule as every protected request
        const decision = await resolveSession({ accessToken }, sessionApi).catch((error: unknown) => {
          throw signInErrors.toSignInActionError(error);
        });
        if (decision.kind === 'forbidden') throw new ActionError({ code: 'FORBIDDEN', message: forbiddenMessage });
        if (decision.kind === 'login') throw signInErrors.createSignInFailedError();

        sessionCookies.writeSessionTokens(context.cookies, setCookies);
        return { next: toSafeNextPath(next ?? null) };
      },
    }),
    signOut: defineAction({
      accept: 'form',
      handler: async (_input, context) => {
        const tokens = sessionCookies.readSessionTokens(context.cookies);
        sessionCookies.clearSessionTokens(context.cookies);
        try {
          await closeApiSession(tokens, sessionApi);
        } catch {
          throw new ActionError({ code: 'SERVICE_UNAVAILABLE', message: SHARED_AUTH_MESSAGES.SIGN_OUT_FAILED });
        }
      },
    }),
  };
};
