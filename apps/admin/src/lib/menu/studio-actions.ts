import { ActionError } from 'astro:actions';
import { validate as isUuid } from 'uuid';
import { readFormText, type FormFailure } from '@flavorview/utils/form-errors';
import { isMoveDirection, planMove, type MoveDirection, type SortOrderUpdate } from './reorder';
import type { StudioStatePatch } from './studio-url';

// What every studio action answers: where the selection goes next, or why the form was not accepted
export type StudioActionSuccess = { ok: true; patch: StudioStatePatch };

export type StudioActionResult = StudioActionSuccess | FormFailure;

export const MOVE_FAILED_MESSAGE = 'No se pudo mover. Inténtalo de nuevo.';

// Leaving the dish (or the new dish form) also leaves its option group
export const CLOSE_INSPECTOR_PATCH: StudioStatePatch = { dishUuid: null, isNewDish: null, optionUuid: null };

export const readUuidField = (formData: FormData, name: string, notFoundMessage: string): string => {
  const value = readFormText(formData, name);
  if (!isUuid(value)) throw new ActionError({ code: 'NOT_FOUND', message: notFoundMessage });
  return value;
};

export const readMoveDirection = (formData: FormData): MoveDirection => {
  const value = readFormText(formData, 'direction');
  if (!isMoveDirection(value)) throw new ActionError({ code: 'BAD_REQUEST', message: MOVE_FAILED_MESSAGE });
  return value;
};

// Independent rows: written in parallel
export const writeSortOrders = async (
  updates: SortOrderUpdate[],
  writeSortOrder: (update: SortOrderUpdate) => Promise<unknown>,
): Promise<void> => {
  await Promise.all(updates.map(writeSortOrder));
};

// A uuid that is not in the owner's own list (another owner's, or already gone) is "not found", never a silent success
export const planListedMove = (
  items: readonly { uuid: string; sortOrder: number }[],
  uuid: string,
  direction: MoveDirection,
  notFoundMessage: string,
): SortOrderUpdate[] => {
  if (!items.some((item) => item.uuid === uuid)) throw new ActionError({ code: 'NOT_FOUND', message: notFoundMessage });
  return planMove(items, uuid, direction);
};
