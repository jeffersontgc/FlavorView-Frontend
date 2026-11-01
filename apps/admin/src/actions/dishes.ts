import { defineAction } from 'astro:actions';
import { toValidationFailure } from '@flavorview/utils/form-errors';
import { POSTED_IMAGE_FAILED_MESSAGE } from '@flavorview/utils/image-upload';
import { buildDishSchema } from '@flavorview/utils/schemas/dish.schema';
import { FLAVORVIEW_FILES_URL } from 'astro:env/server';
import { CreateDishDocument, RemoveDishDocument, UpdateDishDocument } from '../../graphql/generated/graphql';
import { apiRequest } from '../lib/api';
import { requireOwner } from '../lib/auth/require-owner';
import { setFlash } from '../lib/flash';
import {
  buildDishCandidate,
  isModelRemovalConfirmed,
  isRemovingModel,
  readDishFormValues,
  toDishUpdateArgs,
  type DishFormValues,
} from '../lib/menu/dish-form';
import { DISH_PHOTO_FORM_NAMES, getPhotoSlotField, toDishPhotosCandidate, toPhotoSlotErrors } from '../lib/menu/dish-photos-form';
import { uploadPostedImages } from '../lib/uploads/posted-images';
import { fetchAllDishes } from '../lib/menu/load-studio';
import { dishErrors, MENU_ERROR_MESSAGES, toMenuActionError } from '../lib/menu/menu-errors';
import {
  CLOSE_INSPECTOR_PATCH,
  planListedMove,
  readMoveDirection,
  readUuidField,
  writeSortOrders,
  type StudioActionResult,
} from '../lib/menu/studio-actions';

const readDishUuid = (formData: FormData): string => readUuidField(formData, 'uuid', MENU_ERROR_MESSAGES.DISH_NOT_FOUND);

const parseDishValues = (values: DishFormValues) => buildDishSchema(FLAVORVIEW_FILES_URL).safeParse(buildDishCandidate(values));

// Schema errors of the photo list go under the slot the owner typed them in
const toDishValidationFailure = (values: DishFormValues, issues: Parameters<typeof toValidationFailure>[0]) => {
  const failure = toValidationFailure(issues);
  return { ...failure, fieldErrors: toPhotoSlotErrors(failure.fieldErrors, toDishPhotosCandidate(values.photos).slotIndexes) };
};

// Without JS each photo slot may post its original photo: uploaded first, its URL fills the slot
const uploadPostedPhotos = async (formData: FormData, context: Parameters<typeof uploadPostedImages>[2]) => {
  const failure = await uploadPostedImages(formData, [{ urlFieldName: DISH_PHOTO_FORM_NAMES.url, kind: 'dish' }], context);
  return failure ? { ok: false as const, fieldErrors: { [getPhotoSlotField(failure.index)]: POSTED_IMAGE_FAILED_MESSAGE } } : undefined;
};

const create = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const photoFailure = await uploadPostedPhotos(formData, context);
    if (photoFailure) return photoFailure;
    const values = readDishFormValues(formData);
    const parsed = parseDishValues(values);
    if (!parsed.success) return toDishValidationFailure(values, parsed.error.issues);
    try {
      const { data } = await apiRequest(CreateDishDocument, { args: parsed.data }, context);
      setFlash(context.cookies, 'dishCreated');
      return {
        ok: true,
        patch: { ...CLOSE_INSPECTOR_PATCH, categoryUuid: parsed.data.categoryUuid, dishUuid: data.createDish.uuid ?? null },
      };
    } catch (error) {
      return dishErrors.toApiFailure(error);
    }
  },
});

// Also moves the dish when another category is chosen: the selection follows it
const update = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readDishUuid(formData);
    const photoFailure = await uploadPostedPhotos(formData, context);
    if (photoFailure) return photoFailure;
    const values = readDishFormValues(formData);
    const parsed = parseDishValues(values);
    if (!parsed.success) return toDishValidationFailure(values, parsed.error.issues);
    // Emptying the model frees its 3D slot: only with the owner's explicit confirmation (dialog, or checkbox without JS)
    if (isRemovingModel(values) && !isModelRemovalConfirmed(formData)) {
      return { ok: false, fieldErrors: { modelGlbUrl: MENU_ERROR_MESSAGES.MODEL_REMOVAL_NEEDS_CONFIRMATION } };
    }
    try {
      await apiRequest(UpdateDishDocument, { uuid, args: toDishUpdateArgs(parsed.data, values) }, context);
      setFlash(context.cookies, 'dishSaved');
      return { ok: true, patch: { categoryUuid: parsed.data.categoryUuid, dishUuid: uuid } };
    } catch (error) {
      return dishErrors.toApiFailure(error);
    }
  },
});

const move = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readDishUuid(formData);
    const categoryUuid = readUuidField(formData, 'categoryUuid', MENU_ERROR_MESSAGES.CATEGORY_NOT_FOUND);
    const direction = readMoveDirection(formData);
    try {
      const updates = planListedMove(
        await fetchAllDishes(context, categoryUuid),
        uuid,
        direction,
        MENU_ERROR_MESSAGES.DISH_NOT_FOUND,
      );
      await writeSortOrders(updates, ({ uuid: target, sortOrder }) =>
        apiRequest(UpdateDishDocument, { uuid: target, args: { sortOrder } }, context),
      );
    } catch (error) {
      throw toMenuActionError(error, dishErrors, MENU_ERROR_MESSAGES.DISH_SAVE_FAILED);
    }
    setFlash(context.cookies, 'orderSaved');
    return { ok: true, patch: { categoryUuid, dishUuid: uuid } };
  },
});

const remove = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<StudioActionResult> => {
    await requireOwner(context);
    const uuid = readDishUuid(formData);
    try {
      await apiRequest(RemoveDishDocument, { uuid }, context);
    } catch (error) {
      throw toMenuActionError(error, dishErrors, MENU_ERROR_MESSAGES.DISH_SAVE_FAILED);
    }
    setFlash(context.cookies, 'dishRemoved');
    return { ok: true, patch: CLOSE_INSPECTOR_PATCH };
  },
});

export const dishes = { create, update, move, remove };
