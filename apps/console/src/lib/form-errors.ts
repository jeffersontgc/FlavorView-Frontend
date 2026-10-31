import { ApiError } from '@flavorview/utils/api-error';

export type FieldErrors = Record<string, string>;

// Result of a form action that was not accepted: messages under their fields and/or one alert
export type FormFailure = { ok: false; fieldErrors: FieldErrors; message?: string };

type IssueLike = { path: readonly PropertyKey[]; message: string };

export const FORM_ERROR_MESSAGES = {
  EMAIL_TAKEN: 'Este correo ya está en uso',
  SLUG_TAKEN: 'Este slug ya está en uso por otro restaurante',
  CURRENCY_NOT_SUPPORTED: 'La moneda principal debe estar entre las monedas aceptadas',
  NOT_FOUND: 'Restaurante no encontrado',
  INVALID_REQUEST: 'No se pudo leer el formulario. Inténtalo de nuevo.',
  SAVE_FAILED: 'No se pudo guardar el restaurante. Inténtalo de nuevo.',
} as const;

// Messages the API answers with for conflicts that belong to one field (web-be/src/utils/constants.ts)
const API_FIELD_ERRORS: Record<string, { field: string; message: string }> = {
  'Email already in use': { field: 'owner.email', message: FORM_ERROR_MESSAGES.EMAIL_TAKEN },
  'Slug already in use by another restaurant': { field: 'slug', message: FORM_ERROR_MESSAGES.SLUG_TAKEN },
  'The main currency must be one of the supported currencies': {
    field: 'supportedCurrencies',
    message: FORM_ERROR_MESSAGES.CURRENCY_NOT_SUPPORTED,
  },
};

// Anything that does not map to a field is a generic alert: raw API messages could leak internals,
// only an unreachable API has a message safe to show
export const mapApiErrorToField = (error: ApiError): { field?: string; message: string } => {
  const mapped = API_FIELD_ERRORS[error.message];
  if (mapped) return mapped;
  if (error.code === 'NOT_FOUND') return { message: FORM_ERROR_MESSAGES.NOT_FOUND };
  if (error.code === 'NETWORK_ERROR') return { message: error.message };
  return { message: FORM_ERROR_MESSAGES.SAVE_FAILED };
};

export const toApiFailure = (error: unknown): FormFailure => {
  if (!(error instanceof ApiError)) return { ok: false, fieldErrors: {}, message: FORM_ERROR_MESSAGES.SAVE_FAILED };
  const { field, message } = mapApiErrorToField(error);
  return field ? { ok: false, fieldErrors: { [field]: message } } : { ok: false, fieldErrors: {}, message };
};

// One message per field: the first issue wins
export const toValidationFailure = (issues: readonly IssueLike[]): FormFailure => {
  const fieldErrors: FieldErrors = {};
  for (const { path, message } of issues) {
    const field = path.map(String).join('.');
    fieldErrors[field] ??= message;
  }
  return { ok: false, fieldErrors };
};
