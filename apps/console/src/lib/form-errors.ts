import { createApiErrorMapper } from '@flavorview/utils/form-errors';

export { toValidationFailure, type FieldErrors, type FormFailure } from '@flavorview/utils/form-errors';

export const FORM_ERROR_MESSAGES = {
  EMAIL_TAKEN: 'Este correo ya está en uso',
  SLUG_TAKEN: 'Este slug ya está en uso por otro restaurante',
  CURRENCY_NOT_SUPPORTED: 'La moneda principal debe estar entre las monedas aceptadas',
  NOT_FOUND: 'Restaurante no encontrado',
  INVALID_REQUEST: 'No se pudo leer el formulario. Inténtalo de nuevo.',
  SAVE_FAILED: 'No se pudo guardar el restaurante. Inténtalo de nuevo.',
} as const;

// Messages the API answers with for conflicts that belong to one field (web-be/src/utils/constants.ts)
export const { mapApiErrorToField, toApiFailure } = createApiErrorMapper({
  fieldErrors: {
    'Email already in use': { field: 'owner.email', message: FORM_ERROR_MESSAGES.EMAIL_TAKEN },
    'Slug already in use by another restaurant': { field: 'slug', message: FORM_ERROR_MESSAGES.SLUG_TAKEN },
    'The main currency must be one of the supported currencies': {
      field: 'supportedCurrencies',
      message: FORM_ERROR_MESSAGES.CURRENCY_NOT_SUPPORTED,
    },
  },
  notFoundMessage: FORM_ERROR_MESSAGES.NOT_FOUND,
  saveFailedMessage: FORM_ERROR_MESSAGES.SAVE_FAILED,
});
