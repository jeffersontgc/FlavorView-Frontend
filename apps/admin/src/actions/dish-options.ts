import { defineAction } from 'astro:actions';
import { toValidationFailure } from '@flavorview/utils/form-errors';
import { dishOptionItemSchema, dishOptionSchema } from '@flavorview/utils/schemas/dish-option.schema';
import {
  CreateDishOptionDocument,
  CreateDishOptionItemDocument,
  RemoveDishOptionDocument,
  RemoveDishOptionItemDocument,
  UpdateDishOptionDocument,
  UpdateDishOptionItemDocument,
} from '../../graphql/generated/graphql';
import { apiRequest } from '../lib/api';
import { requireOwner } from '../lib/auth/require-owner';
import { setFlash } from '../lib/flash';
import { fetchDishDetail } from '../lib/menu/load-studio';
import { MENU_ERROR_MESSAGES, optionErrors, optionItemErrors, toMenuActionError } from '../lib/menu/menu-errors';
import {
  buildOptionCandidate,
  buildOptionItemCandidate,
  readOptionFormValues,
  readOptionItemFormValues,
} from '../lib/menu/option-form';
import {
  planListedMove,
  readMoveDirection,
  readUuidField,
  writeSortOrders,
  type StudioActionResult,
} from '../lib/menu/studio-actions';

const readDishUuid = (formData: FormData): string =>
  readUuidField(formData, 'dishUuid', MENU_ERROR_MESSAGES.DISH_NOT_FOUND);

const readOptionUuid = (formData: FormData, name: string): string =>
  readUuidField(formData, name, MENU_ERROR_MESSAGES.OPTION_NOT_FOUND);

const readItemUuid = (formData: FormData): string => readUuidField(formData, 'uuid', MENU_ERROR_MESSAGES.ITEM_NOT_FOUND);

const parseOption = (formData: FormData) => dishOptionSchema.safeParse(buildOptionCandidate(readOptionFormValues(formData)));

const parseItem = (formData: FormData) =>
  dishOptionItemSchema.safeParse(buildOptionItemCandidate(readOptionItemFormValues(formData)));

const create = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const dishUuid = readDishUuid(formData);
    const parsed = parseOption(formData);
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      const { data } = await apiRequest(CreateDishOptionDocument, { dishUuid, args: parsed.data }, context);
      setFlash(context.cookies, 'optionCreated');
      return { ok: true, patch: { dishUuid, optionUuid: data.createDishOption.uuid ?? null } };
    } catch (error) {
      return optionErrors.toApiFailure(error);
    }
  },
});

const update = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readOptionUuid(formData, 'uuid');
    const parsed = parseOption(formData);
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(UpdateDishOptionDocument, { uuid, args: parsed.data }, context);
      setFlash(context.cookies, 'optionSaved');
      return { ok: true, patch: { optionUuid: uuid } };
    } catch (error) {
      return optionErrors.toApiFailure(error);
    }
  },
});

const move = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readOptionUuid(formData, 'uuid');
    const dishUuid = readDishUuid(formData);
    const direction = readMoveDirection(formData);
    try {
      const { options } = await fetchDishDetail(context, dishUuid);
      await writeSortOrders(planListedMove(options ?? [], uuid, direction, MENU_ERROR_MESSAGES.OPTION_NOT_FOUND), ({ uuid: target, sortOrder }) =>
        apiRequest(UpdateDishOptionDocument, { uuid: target, args: { sortOrder } }, context),
      );
    } catch (error) {
      throw toMenuActionError(error, optionErrors, MENU_ERROR_MESSAGES.OPTION_SAVE_FAILED);
    }
    setFlash(context.cookies, 'orderSaved');
    return { ok: true, patch: { optionUuid: uuid } };
  },
});

const remove = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readOptionUuid(formData, 'uuid');
    try {
      await apiRequest(RemoveDishOptionDocument, { uuid }, context);
    } catch (error) {
      throw toMenuActionError(error, optionErrors, MENU_ERROR_MESSAGES.OPTION_SAVE_FAILED);
    }
    setFlash(context.cookies, 'optionRemoved');
    return { ok: true, patch: { optionUuid: null } };
  },
});

const createItem = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const optionUuid = readOptionUuid(formData, 'optionUuid');
    const parsed = parseItem(formData);
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(CreateDishOptionItemDocument, { optionUuid, args: parsed.data }, context);
      setFlash(context.cookies, 'itemCreated');
      return { ok: true, patch: { optionUuid } };
    } catch (error) {
      return optionItemErrors.toApiFailure(error);
    }
  },
});

const updateItem = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readItemUuid(formData);
    const optionUuid = readOptionUuid(formData, 'optionUuid');
    const parsed = parseItem(formData);
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(UpdateDishOptionItemDocument, { uuid, args: parsed.data }, context);
      setFlash(context.cookies, 'itemSaved');
      return { ok: true, patch: { optionUuid } };
    } catch (error) {
      return optionItemErrors.toApiFailure(error);
    }
  },
});

const moveItem = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readItemUuid(formData);
    const optionUuid = readOptionUuid(formData, 'optionUuid');
    const dishUuid = readDishUuid(formData);
    const direction = readMoveDirection(formData);
    try {
      const { options } = await fetchDishDetail(context, dishUuid);
      const items = options?.find((option) => option.uuid === optionUuid)?.items ?? [];
      await writeSortOrders(planListedMove(items, uuid, direction, MENU_ERROR_MESSAGES.ITEM_NOT_FOUND), ({ uuid: target, sortOrder }) =>
        apiRequest(UpdateDishOptionItemDocument, { uuid: target, args: { sortOrder } }, context),
      );
    } catch (error) {
      throw toMenuActionError(error, optionItemErrors, MENU_ERROR_MESSAGES.ITEM_SAVE_FAILED);
    }
    setFlash(context.cookies, 'orderSaved');
    return { ok: true, patch: { optionUuid } };
  },
});

const removeItem = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readItemUuid(formData);
    const optionUuid = readOptionUuid(formData, 'optionUuid');
    try {
      await apiRequest(RemoveDishOptionItemDocument, { uuid }, context);
    } catch (error) {
      throw toMenuActionError(error, optionItemErrors, MENU_ERROR_MESSAGES.ITEM_SAVE_FAILED);
    }
    setFlash(context.cookies, 'itemRemoved');
    return { ok: true, patch: { optionUuid } };
  },
});

export const dishOptions = { create, update, move, remove, createItem, updateItem, moveItem, removeItem };
