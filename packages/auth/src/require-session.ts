import { ActionError, type ActionAPIContext } from 'astro:actions';
import type { RequestSessionResolver } from './request-session';
import type { SessionUser } from './session-guard';

// Actions check the session again: they never trust that the page that posted them was protected
export const createSessionRequirement =
  <TUser extends SessionUser>(resolveRequestSession: RequestSessionResolver<TUser>) =>
  async (context: Pick<ActionAPIContext, 'cookies'>): Promise<TUser> => {
    const decision = await resolveRequestSession(context.cookies);
    if (decision.kind === 'login') throw new ActionError({ code: 'UNAUTHORIZED' });
    if (decision.kind === 'forbidden') throw new ActionError({ code: 'FORBIDDEN' });
    return decision.user;
  };
