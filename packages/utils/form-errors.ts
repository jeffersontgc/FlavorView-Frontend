import { ApiError } from './api-error';

export type FieldErrors = Record<string, string>;

// Result of a form action that was not accepted: messages under their fields and/or one alert
export type FormFailure = { ok: false; fieldErrors: FieldErrors; message?: string };

export type ApiFieldError = { field: string; message: string };

type IssueLike = { path: readonly PropertyKey[]; message: string };

type ApiErrorMapperConfig = {
  // API messages of conflicts that belong to one field, keyed by the exact message the API answers with
  fieldErrors: Record<string, ApiFieldError>;
  // API messages of conflicts that are not about one field, keyed the same way, with the alert to show
  alertMessages?: Record<string, string>;
  notFoundMessage: string;
  saveFailedMessage: string;
};

export type ApiErrorMapper = {
  mapApiErrorToField: (error: ApiError) => { field?: string; message: string };
  toApiFailure: (error: unknown) => FormFailure;
};

// Anything that does not map to a field is a generic alert: raw API messages could leak internals,
// only an unreachable API has a message safe to show
export const createApiErrorMapper = ({
  fieldErrors,
  alertMessages = {},
  notFoundMessage,
  saveFailedMessage,
}: ApiErrorMapperConfig): ApiErrorMapper => {
  const mapApiErrorToField = (error: ApiError): { field?: string; message: string } => {
    const mapped = Object.hasOwn(fieldErrors, error.message) ? fieldErrors[error.message] : undefined;
    if (mapped) return mapped;
    const alertMessage = Object.hasOwn(alertMessages, error.message) ? alertMessages[error.message] : undefined;
    if (alertMessage) return { message: alertMessage };
    if (error.code === 'NOT_FOUND') return { message: notFoundMessage };
    if (error.code === 'NETWORK_ERROR') return { message: error.message };
    return { message: saveFailedMessage };
  };

  const toApiFailure = (error: unknown): FormFailure => {
    if (!(error instanceof ApiError)) return { ok: false, fieldErrors: {}, message: saveFailedMessage };
    const { field, message } = mapApiErrorToField(error);
    return field ? { ok: false, fieldErrors: { [field]: message } } : { ok: false, fieldErrors: {}, message };
  };

  return { mapApiErrorToField, toApiFailure };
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

export const readFormText = (formData: FormData, name: string): string => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
};

// The first field of a form, in visual order, that has an error: it receives the focus
export const getFirstErrorField = <TField extends string>(
  fieldOrder: readonly TField[],
  errors: FieldErrors,
): TField | undefined => fieldOrder.find((field) => errors[field] !== undefined);
