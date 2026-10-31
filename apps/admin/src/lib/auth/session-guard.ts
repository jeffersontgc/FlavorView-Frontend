import {
  resolveSession,
  type SessionDecision as SharedSessionDecision,
  type SessionDeps as SharedSessionDeps,
} from '@flavorview/auth/session-guard';
import type { SessionTokens } from '@flavorview/auth/session-cookies';
import type { MeQuery } from '../../../graphql/generated/graphql';
import { ADMIN_ROLE } from './constants';

export type MeUser = MeQuery['me'];
export type SessionDecision = SharedSessionDecision<MeUser>;
export type SessionDeps = SharedSessionDeps<MeUser>;

// Only a restaurant owner may use the panel
export const resolveOwnerSession = (tokens: SessionTokens, deps: SessionDeps): Promise<SessionDecision> =>
  resolveSession(tokens, deps, ADMIN_ROLE);
