import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { requestGraphQL } from '@flavorview/utils/api-client';
import { API_COOKIES } from './constants';
import type { SessionDeps, SessionUser } from './session-guard';

type NoVariables = { [key: string]: never };

// Each app passes its own generated documents (same operations, generated per app)
export type SessionDocuments<TUser extends SessionUser> = {
  me: TypedDocumentNode<{ me: TUser }, NoVariables>;
  refreshSession: TypedDocumentNode<unknown, NoVariables>;
  signOut: TypedDocumentNode<unknown, NoVariables>;
};

// refreshSession only reads the refresh token from the API's own cookie
const buildRefreshCookieHeader = (refreshToken: string): string =>
  `${API_COOKIES.REFRESH_TOKEN}=${encodeURIComponent(refreshToken)}`;

export const createSessionApi = <TUser extends SessionUser>(
  apiUrl: string,
  documents: SessionDocuments<TUser>,
): SessionDeps<TUser> => ({
  fetchMe: async (accessToken) => (await requestGraphQL(documents.me, {}, { apiUrl, accessToken })).data.me,
  refresh: async (refreshToken) => {
    const cookieHeader = buildRefreshCookieHeader(refreshToken);
    const { setCookies } = await requestGraphQL(documents.refreshSession, {}, { apiUrl, cookieHeader });
    return { setCookies };
  },
  signOut: async (accessToken) => {
    await requestGraphQL(documents.signOut, {}, { apiUrl, accessToken });
  },
});
