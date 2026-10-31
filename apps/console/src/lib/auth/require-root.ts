import { ActionError, type ActionAPIContext } from 'astro:actions';
import { resolveRequestSession } from './resolve-request-session';
import type { MeUser } from './session-guard';

// Actions check the session again: they never trust that the page that posted them was protected
export const requireRoot = async (context: Pick<ActionAPIContext, 'cookies'>): Promise<MeUser> => {
  const decision = await resolveRequestSession(context.cookies);
  if (decision.kind === 'login') throw new ActionError({ code: 'UNAUTHORIZED' });
  if (decision.kind === 'forbidden') throw new ActionError({ code: 'FORBIDDEN' });
  return decision.user;
};
