import {
  resolveSession,
  type SessionDecision as SharedSessionDecision,
  type SessionDeps as SharedSessionDeps,
} from '@flavorview/auth/session-guard';
import type { SessionTokens } from '@flavorview/auth/session-cookies';
import type { MeQuery } from '../../../graphql/generated/graphql';
import { CONSOLE_ROLE } from './constants';

export type MeUser = MeQuery['me'];
export type SessionDecision = SharedSessionDecision<MeUser>;
export type SessionDeps = SharedSessionDeps<MeUser>;

// Only a root may use the console
export const resolveConsoleSession = (tokens: SessionTokens, deps: SessionDeps): Promise<SessionDecision> =>
  resolveSession(tokens, deps, CONSOLE_ROLE);
