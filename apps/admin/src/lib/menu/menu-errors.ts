import { ActionError } from 'astro:actions';
import { ApiError } from '@flavorview/utils/api-error';
import { createApiErrorMapper, type ApiErrorMapper } from '@flavorview/utils/form-errors';
import { MENU_SCHEMA_MESSAGES } from '@flavorview/utils/schemas/menu-fields';
import { DISH_PHOTOS_FIELD } from './dish-photos-form';

export const MENU_ERROR_MESSAGES = {
  CATEGORY_NOT_FOUND: 'Esta categoría ya no existe. Recarga la página.',
  CATEGORY_GONE: 'Esa categoría ya no existe: elige otra',
  CATEGORY_SAVE_FAILED: 'No se pudo guardar la categoría. Inténtalo de nuevo.',
  DISH_NOT_FOUND: 'Este plato ya no existe. Recarga la página.',
  DISH_SLUG_TAKEN: 'Otro plato de esta categoría ya usa este slug',
  DISH_SAVE_FAILED: 'No se pudo guardar el plato. Inténtalo de nuevo.',
  DISH_CHANGED: 'Este plato cambió mientras lo editabas. Recarga para ver los cambios.',
  MODEL_REMOVAL_NEEDS_CONFIRMATION: 'Se quitará el modelo 3D y se liberará su cupo. Confirma para guardar.',
  OPTION_NOT_FOUND: 'Este grupo de opciones ya no existe. Recarga la página.',
  OPTION_SAVE_FAILED: 'No se pudo guardar el grupo de opciones. Inténtalo de nuevo.',
  ITEM_NOT_FOUND: 'Esta opción ya no existe. Recarga la página.',
  ITEM_SAVE_FAILED: 'No se pudo guardar la opción. Inténtalo de nuevo.',
  INVALID_REQUEST: 'No se pudo leer el formulario. Inténtalo de nuevo.',
} as const;

// Exact messages of web-be/src/utils/constants.ts that belong to one field
const API_MESSAGES = {
  CATEGORY_NOT_FOUND: 'Category not found',
  DISH_SLUG_TAKEN: 'Slug already in use by another dish of this category',
  DISH_CHANGED: 'The dish changed since it was read',
  PHOTO_URL_NOT_ALLOWED: 'Photo URLs must use https or point to the FlavorView file storage',
  TOO_MANY_PHOTOS: 'A dish has at most 5 photos',
  DUPLICATE_PHOTOS: 'A photo appears more than once',
  MAIN_PHOTO_NOT_IN_PHOTOS: 'The main photo (imageUrl) must be one of imageUrls',
  MIN_ABOVE_MAX: 'minSelections cannot be greater than maxSelections',
  REQUIRED_WITHOUT_MIN: 'A required option needs minSelections of at least 1',
  MIN_WITHOUT_REQUIRED: 'An option with minSelections above 0 must be required',
} as const;

export const categoryErrors = createApiErrorMapper({
  fieldErrors: {},
  notFoundMessage: MENU_ERROR_MESSAGES.CATEGORY_NOT_FOUND,
  saveFailedMessage: MENU_ERROR_MESSAGES.CATEGORY_SAVE_FAILED,
});

export const dishErrors = createApiErrorMapper({
  fieldErrors: {
    [API_MESSAGES.DISH_SLUG_TAKEN]: { field: 'slug', message: MENU_ERROR_MESSAGES.DISH_SLUG_TAKEN },
    [API_MESSAGES.CATEGORY_NOT_FOUND]: { field: 'categoryUuid', message: MENU_ERROR_MESSAGES.CATEGORY_GONE },
    [API_MESSAGES.PHOTO_URL_NOT_ALLOWED]: { field: DISH_PHOTOS_FIELD, message: MENU_SCHEMA_MESSAGES.URL_INVALID },
    [API_MESSAGES.TOO_MANY_PHOTOS]: { field: DISH_PHOTOS_FIELD, message: MENU_SCHEMA_MESSAGES.PHOTOS_TOO_MANY },
    [API_MESSAGES.DUPLICATE_PHOTOS]: { field: DISH_PHOTOS_FIELD, message: MENU_SCHEMA_MESSAGES.PHOTO_DUPLICATE },
    [API_MESSAGES.MAIN_PHOTO_NOT_IN_PHOTOS]: { field: DISH_PHOTOS_FIELD, message: MENU_SCHEMA_MESSAGES.MAIN_PHOTO_MISSING },
  },
  alertMessages: { [API_MESSAGES.DISH_CHANGED]: MENU_ERROR_MESSAGES.DISH_CHANGED },
  notFoundMessage: MENU_ERROR_MESSAGES.DISH_NOT_FOUND,
  saveFailedMessage: MENU_ERROR_MESSAGES.DISH_SAVE_FAILED,
});

export const optionErrors = createApiErrorMapper({
  fieldErrors: {
    [API_MESSAGES.MIN_ABOVE_MAX]: { field: 'minSelections', message: MENU_SCHEMA_MESSAGES.MIN_ABOVE_MAX },
    [API_MESSAGES.REQUIRED_WITHOUT_MIN]: { field: 'minSelections', message: MENU_SCHEMA_MESSAGES.REQUIRED_WITHOUT_MIN },
    [API_MESSAGES.MIN_WITHOUT_REQUIRED]: { field: 'minSelections', message: MENU_SCHEMA_MESSAGES.MIN_WITHOUT_REQUIRED },
  },
  notFoundMessage: MENU_ERROR_MESSAGES.OPTION_NOT_FOUND,
  saveFailedMessage: MENU_ERROR_MESSAGES.OPTION_SAVE_FAILED,
});

export const optionItemErrors = createApiErrorMapper({
  fieldErrors: {},
  notFoundMessage: MENU_ERROR_MESSAGES.ITEM_NOT_FOUND,
  saveFailedMessage: MENU_ERROR_MESSAGES.ITEM_SAVE_FAILED,
});

// Actions without fields (move, hide, remove) throw: the page shows `error.message`, so only copy written here
export const toMenuActionError = (error: unknown, mapper: ApiErrorMapper, fallbackMessage: string): ActionError => {
  if (error instanceof ActionError) return error;
  const message = error instanceof ApiError ? mapper.mapApiErrorToField(error).message : fallbackMessage;
  const code = error instanceof ApiError && error.code === 'NOT_FOUND' ? 'NOT_FOUND' : 'INTERNAL_SERVER_ERROR';
  return new ActionError({ code, message });
};
