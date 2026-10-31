import { ActionError, defineAction } from 'astro:actions';
import { validate as isUuid } from 'uuid';
import { ApiError } from '@flavorview/utils/api-error';
import { ActivateOwnerDocument, DeactivateOwnerDocument } from '../../graphql/generated/graphql';
import { apiRequest } from '../lib/api';
import { requireRoot } from '../lib/auth/require-root';
import { setFlash } from '../lib/flash';
import { OWNERS_MESSAGES } from '../lib/owners/owners-view';
import { readFormText } from '../lib/restaurants/restaurant-form';

const readOwnerUuid = (formData: FormData): string => {
  const uuid = readFormText(formData, 'uuid');
  if (!isUuid(uuid)) throw new ActionError({ code: 'NOT_FOUND', message: OWNERS_MESSAGES.INVALID_OWNER });
  return uuid;
};

// The pages show `error.message`, so only copy written here may reach it
const toActionError = (error: unknown): ActionError =>
  new ActionError({
    code: error instanceof ApiError && error.code === 'NOT_FOUND' ? 'NOT_FOUND' : 'INTERNAL_SERVER_ERROR',
    message: error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : OWNERS_MESSAGES.ACTION_FAILED,
  });

const deactivate = defineAction({
  accept: 'form',
  handler: async (formData, context) => {
    await requireRoot(context);
    const uuid = readOwnerUuid(formData);
    try {
      await apiRequest(DeactivateOwnerDocument, { uuid }, context);
    } catch (error) {
      throw toActionError(error);
    }
    setFlash(context.cookies, 'ownerDeactivated');
    return { uuid };
  },
});

const activate = defineAction({
  accept: 'form',
  handler: async (formData, context) => {
    await requireRoot(context);
    const uuid = readOwnerUuid(formData);
    try {
      await apiRequest(ActivateOwnerDocument, { uuid }, context);
    } catch (error) {
      throw toActionError(error);
    }
    setFlash(context.cookies, 'ownerActivated');
    return { uuid };
  },
});

export const owners = { deactivate, activate };
