import { defineAction } from 'astro:actions';
import { readFormText, toValidationFailure } from '@flavorview/utils/form-errors';
import { categorySchema } from '@flavorview/utils/schemas/category.schema';
import {
  CreateCategoryDocument,
  RemoveCategoryDocument,
  UpdateCategoryDocument,
} from '../../graphql/generated/graphql';
import { apiRequest } from '../lib/api';
import { requireOwner } from '../lib/auth/require-owner';
import { setFlash } from '../lib/flash';
import { buildCategoryCandidate, readCategoryFormValues, toCategoryUpdateArgs } from '../lib/menu/category-form';
import { fetchAllCategories } from '../lib/menu/load-studio';
import { categoryErrors, MENU_ERROR_MESSAGES, toMenuActionError } from '../lib/menu/menu-errors';
import {
  CLOSE_INSPECTOR_PATCH,
  planListedMove,
  readMoveDirection,
  readUuidField,
  writeSortOrders,
  type StudioActionResult,
} from '../lib/menu/studio-actions';
import { SWITCH_ON_VALUE } from '../lib/menu/form-values';

const readCategoryUuid = (formData: FormData): string =>
  readUuidField(formData, 'uuid', MENU_ERROR_MESSAGES.CATEGORY_NOT_FOUND);

const create = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const parsed = categorySchema.safeParse(buildCategoryCandidate(readCategoryFormValues(formData)));
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      const { data } = await apiRequest(CreateCategoryDocument, { args: parsed.data }, context);
      setFlash(context.cookies, 'categoryCreated');
      return { ok: true, patch: { ...CLOSE_INSPECTOR_PATCH, categoryUuid: data.createCategory.uuid ?? null } };
    } catch (error) {
      return categoryErrors.toApiFailure(error);
    }
  },
});

const update = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readCategoryUuid(formData);
    const parsed = categorySchema.safeParse(buildCategoryCandidate(readCategoryFormValues(formData)));
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(UpdateCategoryDocument, { uuid, args: toCategoryUpdateArgs(parsed.data) }, context);
      setFlash(context.cookies, 'categorySaved');
      return { ok: true, patch: { categoryUuid: uuid } };
    } catch (error) {
      return categoryErrors.toApiFailure(error);
    }
  },
});

const setVisibility = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readCategoryUuid(formData);
    const isActive = readFormText(formData, 'isActive') === SWITCH_ON_VALUE;
    try {
      await apiRequest(UpdateCategoryDocument, { uuid, args: { isActive } }, context);
    } catch (error) {
      throw toMenuActionError(error, categoryErrors, MENU_ERROR_MESSAGES.CATEGORY_SAVE_FAILED);
    }
    setFlash(context.cookies, isActive ? 'categoryShown' : 'categoryHidden');
    return { ok: true, patch: { categoryUuid: uuid } };
  },
});

const move = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readCategoryUuid(formData);
    const direction = readMoveDirection(formData);
    try {
      const updates = planListedMove(await fetchAllCategories(context), uuid, direction, MENU_ERROR_MESSAGES.CATEGORY_NOT_FOUND);
      await writeSortOrders(updates, ({ uuid: target, sortOrder }) =>
        apiRequest(UpdateCategoryDocument, { uuid: target, args: { sortOrder } }, context),
      );
    } catch (error) {
      throw toMenuActionError(error, categoryErrors, MENU_ERROR_MESSAGES.CATEGORY_SAVE_FAILED);
    }
    setFlash(context.cookies, 'orderSaved');
    return { ok: true, patch: { categoryUuid: uuid } };
  },
});

const remove = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readCategoryUuid(formData);
    try {
      await apiRequest(RemoveCategoryDocument, { uuid }, context);
    } catch (error) {
      throw toMenuActionError(error, categoryErrors, MENU_ERROR_MESSAGES.CATEGORY_SAVE_FAILED);
    }
    setFlash(context.cookies, 'categoryRemoved');
    return { ok: true, patch: { ...CLOSE_INSPECTOR_PATCH, categoryUuid: null } };
  },
});

export const categories = { create, update, setVisibility, move, remove };
