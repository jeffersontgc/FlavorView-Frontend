import { createSessionRequirement } from '@flavorview/auth/require-session';
import { resolveRequestSession } from './resolve-request-session';

// Actions check the session again: they never trust that the page that posted them was protected
export const requireOwner = createSessionRequirement(resolveRequestSession);
