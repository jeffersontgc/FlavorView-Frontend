import { ActionError, defineAction } from 'astro:actions';
import { validate as isUuid } from 'uuid';
import { ApiError } from '@flavorview/utils/api-error';
import { FLAVORVIEW_FILES_URL } from 'astro:env/server';
import { POSTED_IMAGE_FAILED_MESSAGE } from '@flavorview/utils/image-upload';
import { buildCreateRestaurantSchema, buildRestaurantFieldsSchema } from '@flavorview/utils/schemas/restaurant.schema';
import {
  CreateRestaurantDocument,
  RemoveRestaurantDocument,
  UpdateRestaurantDocument,
} from '../../graphql/generated/graphql';
import { apiRequest } from '../lib/api';
import { requireRoot } from '../lib/auth/require-root';
import { setFlash } from '../lib/flash';
import { FORM_ERROR_MESSAGES, mapApiErrorToField, toApiFailure, toValidationFailure, type FormFailure } from '../lib/form-errors';
import {
  buildRestaurantCandidate,
  readFormText,
  readOwnerInput,
  type SavedRestaurant,
  readRestaurantFormValues,
  toUpdateArgs,
} from '../lib/restaurants/restaurant-form';
import { uploadPostedImages } from '../lib/uploads/posted-images';

// Without JS the edit form posts the original logo and cover: uploaded for this restaurant before saving
const RESTAURANT_IMAGE_FIELDS = [
  { urlFieldName: 'logoUrl', kind: 'logo' },
  { urlFieldName: 'coverImageUrl', kind: 'cover' },
] as const;

const readRestaurantUuid = (formData: FormData): string => {
  const uuid = readFormText(formData, 'uuid');
  if (!isUuid(uuid)) throw new ActionError({ code: 'NOT_FOUND', message: FORM_ERROR_MESSAGES.NOT_FOUND });
  return uuid;
};

// The pages show `error.message`, so only copy written here may reach it
const toActionError = (error: unknown): ActionError => {
  const { message } = error instanceof ApiError ? mapApiErrorToField(error) : { message: FORM_ERROR_MESSAGES.SAVE_FAILED };
  const code = error instanceof ApiError && error.code === 'NOT_FOUND' ? 'NOT_FOUND' : 'INTERNAL_SERVER_ERROR';
  return new ActionError({ code, message });
};

const create = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<SavedRestaurant | FormFailure> => {
    await requireRoot(context);
    // Uploaded logos and covers live in our storage (http on localhost in development)
    const parsed = buildCreateRestaurantSchema(FLAVORVIEW_FILES_URL).safeParse({
      ...buildRestaurantCandidate(readRestaurantFormValues(formData)),
      owner: readOwnerInput(formData),
    });
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      const { data } = await apiRequest(CreateRestaurantDocument, { args: parsed.data }, context);
      setFlash(context.cookies, 'restaurantCreated');
      return { ok: true, uuid: data.createRestaurant.uuid };
    } catch (error) {
      return toApiFailure(error);
    }
  },
});

const update = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<SavedRestaurant | FormFailure> => {
    await requireRoot(context);
    const uuid = readRestaurantUuid(formData);
    const imageFailure = await uploadPostedImages(formData, RESTAURANT_IMAGE_FIELDS, context, uuid);
    if (imageFailure) return { ok: false, fieldErrors: { [imageFailure.urlFieldName]: POSTED_IMAGE_FAILED_MESSAGE } };
    const parsed = buildRestaurantFieldsSchema(FLAVORVIEW_FILES_URL).safeParse(buildRestaurantCandidate(readRestaurantFormValues(formData)));
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(UpdateRestaurantDocument, { uuid, args: toUpdateArgs(parsed.data) }, context);
      setFlash(context.cookies, 'restaurantUpdated');
      return { ok: true, uuid };
    } catch (error) {
      return toApiFailure(error);
    }
  },
});

const setActive = defineAction({
  accept: 'form',
  handler: async (formData, context) => {
    await requireRoot(context);
    const uuid = readRestaurantUuid(formData);
    const isActive = readFormText(formData, 'isActive') === 'true';
    try {
      await apiRequest(UpdateRestaurantDocument, { uuid, args: { isActive } }, context);
    } catch (error) {
      throw toActionError(error);
    }
    setFlash(context.cookies, isActive ? 'restaurantActivated' : 'restaurantDeactivated');
    return { uuid };
  },
});

const remove = defineAction({
  accept: 'form',
  handler: async (formData, context) => {
    await requireRoot(context);
    const uuid = readRestaurantUuid(formData);
    try {
      await apiRequest(RemoveRestaurantDocument, { uuid }, context);
    } catch (error) {
      throw toActionError(error);
    }
    setFlash(context.cookies, 'restaurantRemoved');
    return { uuid };
  },
});

export const restaurants = { create, update, setActive, remove };
