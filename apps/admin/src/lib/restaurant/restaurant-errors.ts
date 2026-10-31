import { ApiError } from '@flavorview/utils/api-error';
import { createApiErrorMapper } from '@flavorview/utils/form-errors';

export const RESTAURANT_ERROR_MESSAGES = {
  LOAD_FAILED: 'No se pudieron cargar los datos de tu restaurante. Inténtalo de nuevo.',
  SAVE_FAILED: 'No se pudieron guardar los cambios. Inténtalo de nuevo.',
  NOT_FOUND: 'No encontramos tu restaurante. Recarga la página.',
  INVALID_REQUEST: 'No se pudo leer el formulario. Inténtalo de nuevo.',
  SLUG_TAKEN: 'Ese enlace ya lo usa otro restaurante. Prueba con otro.',
  SLUG_NEEDS_CONFIRMATION: 'Confirma que entiendes que los QR que ya imprimiste dejarán de funcionar.',
} as const;

// Exact message of web-be/src/utils/constants.ts (RESTAURANT_MESSAGES.SLUG_TAKEN)
const API_SLUG_TAKEN = 'Slug already in use by another restaurant';

export const restaurantErrors = createApiErrorMapper({
  fieldErrors: { [API_SLUG_TAKEN]: { field: 'slug', message: RESTAURANT_ERROR_MESSAGES.SLUG_TAKEN } },
  notFoundMessage: RESTAURANT_ERROR_MESSAGES.NOT_FOUND,
  saveFailedMessage: RESTAURANT_ERROR_MESSAGES.SAVE_FAILED,
});

// Only an unreachable API has a message safe and useful to show; anything else could leak internals
export const toRestaurantLoadError = (error: unknown): string =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : RESTAURANT_ERROR_MESSAGES.LOAD_FAILED;
