import { FLAVORVIEW_API_URL } from 'astro:env/server';
import { createSessionApi } from '@flavorview/auth/session-api';
import { MeDocument, RefreshSessionDocument, SignOutDocument } from '../../../graphql/generated/graphql';

export const sessionApi = createSessionApi(FLAVORVIEW_API_URL, {
  me: MeDocument,
  refreshSession: RefreshSessionDocument,
  signOut: SignOutDocument,
});
