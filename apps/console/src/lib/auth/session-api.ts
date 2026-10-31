import { MeDocument, RefreshSessionDocument, SignOutDocument } from '../../../graphql/generated/graphql';
import { callApi } from '../api';
import { API_COOKIES } from './constants';
import type { SessionDeps } from './session-guard';

// refreshSession only reads the refresh token from the API's own cookie
const buildRefreshCookieHeader = (refreshToken: string): string =>
  `${API_COOKIES.REFRESH_TOKEN}=${encodeURIComponent(refreshToken)}`;

export const sessionApi: SessionDeps = {
  fetchMe: async (accessToken) => (await callApi(MeDocument, {}, { accessToken })).data.me,
  refresh: async (refreshToken) => {
    const { setCookies } = await callApi(RefreshSessionDocument, {}, { cookieHeader: buildRefreshCookieHeader(refreshToken) });
    return { setCookies };
  },
  signOut: async (accessToken) => {
    await callApi(SignOutDocument, {}, { accessToken });
  },
};
