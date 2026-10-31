import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { FORM_ERROR_MESSAGES, mapApiErrorToField, toApiFailure, toValidationFailure } from './form-errors';

describe('mapApiErrorToField', () => {
  it.each([
    ['Email already in use', 'owner.email', FORM_ERROR_MESSAGES.EMAIL_TAKEN],
    ['Slug already in use by another restaurant', 'slug', FORM_ERROR_MESSAGES.SLUG_TAKEN],
    ['The main currency must be one of the supported currencies', 'supportedCurrencies', FORM_ERROR_MESSAGES.CURRENCY_NOT_SUPPORTED],
  ])('puts "%s" under %s', (apiMessage, field, message) => {
    expect(mapApiErrorToField(new ApiError(apiMessage, 'CONFLICT'))).toEqual({ field, message });
  });

  it('turns NOT_FOUND into the not-found alert', () => {
    expect(mapApiErrorToField(new ApiError('Restaurant 9 not found', 'NOT_FOUND'))).toEqual({ message: FORM_ERROR_MESSAGES.NOT_FOUND });
  });

  it('keeps the network message', () => {
    expect(mapApiErrorToField(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR')).message).toBe('No se pudo conectar con el servidor');
  });

  it('never returns a raw API message', () => {
    const raw = 'relation "users" does not exist';

    expect(mapApiErrorToField(new ApiError(raw, 'INTERNAL_SERVER_ERROR'))).toEqual({ message: FORM_ERROR_MESSAGES.SAVE_FAILED });
    expect(JSON.stringify(toApiFailure(new ApiError(raw, 'BAD_REQUEST')))).not.toContain(raw);
  });

  it('gives a non-API error the generic alert', () => {
    expect(toApiFailure(new Error('boom'))).toEqual({ ok: false, fieldErrors: {}, message: FORM_ERROR_MESSAGES.SAVE_FAILED });
  });

  it('keeps the first issue per field and names nested fields with a dot', () => {
    expect(
      toValidationFailure([
        { path: ['owner', 'email'], message: 'Ingresa un correo válido' },
        { path: ['owner', 'email'], message: 'Máximo 255 caracteres' },
      ]),
    ).toEqual({ ok: false, fieldErrors: { 'owner.email': 'Ingresa un correo válido' } });
  });
});
