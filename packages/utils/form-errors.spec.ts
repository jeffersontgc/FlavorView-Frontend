import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { createApiErrorMapper, getFirstErrorField, readFormText, toValidationFailure } from './form-errors';

const SLUG_TAKEN_API = 'Slug already in use by another dish of this category';

const mapper = createApiErrorMapper({
  fieldErrors: { [SLUG_TAKEN_API]: { field: 'slug', message: 'Otro plato ya usa este slug' } },
  notFoundMessage: 'Este plato ya no existe.',
  saveFailedMessage: 'No se pudo guardar el plato.',
});

describe('createApiErrorMapper', () => {
  it('puts a known API conflict under its field', () => {
    expect(mapper.mapApiErrorToField(new ApiError(SLUG_TAKEN_API, 'CONFLICT'))).toEqual({ field: 'slug', message: 'Otro plato ya usa este slug' });
    expect(mapper.toApiFailure(new ApiError(SLUG_TAKEN_API, 'CONFLICT'))).toEqual({ ok: false, fieldErrors: { slug: 'Otro plato ya usa este slug' } });
  });

  it('turns NOT_FOUND into its alert', () => {
    expect(mapper.toApiFailure(new ApiError('Dish 9 not found', 'NOT_FOUND'))).toEqual({ ok: false, fieldErrors: {}, message: 'Este plato ya no existe.' });
  });

  it('keeps a network message, which is safe to show', () => {
    expect(mapper.mapApiErrorToField(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR')).message).toBe('No se pudo conectar con el servidor');
  });

  it('never shows a raw API message', () => {
    const failure = mapper.toApiFailure(new ApiError('duplicate key value violates unique constraint "dishes_pkey"', 'INTERNAL_SERVER_ERROR'));

    expect(failure).toEqual({ ok: false, fieldErrors: {}, message: 'No se pudo guardar el plato.' });
  });

  it('does not match an API message through the prototype chain', () => {
    expect(mapper.mapApiErrorToField(new ApiError('toString', 'BAD_REQUEST'))).toEqual({ message: 'No se pudo guardar el plato.' });
  });

  it('gives a non-API error the save-failed alert', () => {
    expect(mapper.toApiFailure(new TypeError('x'))).toEqual({ ok: false, fieldErrors: {}, message: 'No se pudo guardar el plato.' });
  });
});

describe('toValidationFailure', () => {
  it('keeps the first message per field and joins nested paths', () => {
    const failure = toValidationFailure([
      { path: ['name'], message: 'Este campo es obligatorio' },
      { path: ['name'], message: 'Máximo 150 caracteres' },
      { path: ['owner', 'email'], message: 'Ingresa un correo válido' },
    ]);

    expect(failure).toEqual({ ok: false, fieldErrors: { name: 'Este campo es obligatorio', 'owner.email': 'Ingresa un correo válido' } });
  });
});

describe('readFormText / getFirstErrorField', () => {
  it('reads text fields and treats files or missing fields as empty', () => {
    const formData = new FormData();
    formData.append('name', 'Pastel');
    formData.append('photo', new Blob(['x']));

    expect(readFormText(formData, 'name')).toBe('Pastel');
    expect(readFormText(formData, 'photo')).toBe('');
    expect(readFormText(formData, 'missing')).toBe('');
  });

  it('picks the first field with an error in visual order', () => {
    expect(getFirstErrorField(['name', 'slug', 'price'], { price: 'x', slug: 'y' })).toBe('slug');
    expect(getFirstErrorField(['name'], {})).toBeUndefined();
  });
});
