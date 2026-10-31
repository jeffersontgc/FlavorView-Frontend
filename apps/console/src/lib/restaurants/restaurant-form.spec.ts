import { describe, expect, it } from 'vitest';
import { FORM_ERROR_MESSAGES } from '../form-errors';
import {
  buildFormContext,
  buildRestaurantCandidate,
  EMPTY_FORM_VALUES,
  getFirstErrorField,
  readRestaurantFormValues,
  readSubmittedValues,
  toUpdateArgs,
} from './restaurant-form';

const URL_ON_CONSOLE = 'http://localhost:4322/restaurants/new';

const formWith = (fields: Record<string, string | string[]>): FormData => {
  const formData = new FormData();
  Object.entries(fields).forEach(([name, value]) => [value].flat().forEach((entry) => formData.append(name, entry)));
  return formData;
};

describe('readRestaurantFormValues', () => {
  it('never keeps the owner password and ignores files among the currencies', () => {
    const formData = formWith({ name: 'La Terraza', 'owner.email': 'a@b.test', 'owner.password': 'Secreta12345', supportedCurrencies: ['NIO', 'USD'] });
    formData.append('supportedCurrencies', new Blob(['x']));

    const values = readRestaurantFormValues(formData);

    expect(JSON.stringify(values)).not.toContain('Secreta12345');
    expect(values.supportedCurrencies).toEqual(['NIO', 'USD']);
  });
});

describe('readSubmittedValues (I3 regression)', () => {
  it('returns null, never throws, for a malformed multipart body', async () => {
    const request = new Request(URL_ON_CONSOLE, { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=x' }, body: 'garbage' });

    expect(await readSubmittedValues(request)).toBeNull();
  });

  it('returns undefined for a GET or a JSON post', async () => {
    expect(await readSubmittedValues(new Request(URL_ON_CONSOLE))).toBeUndefined();
    expect(
      await readSubmittedValues(new Request(URL_ON_CONSOLE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })),
    ).toBeUndefined();
  });

  it('shows the invalid-request alert for an unreadable body', () => {
    expect(buildFormContext(null, EMPTY_FORM_VALUES, undefined).alertMessage).toBe(FORM_ERROR_MESSAGES.INVALID_REQUEST);
  });
});

describe('buildRestaurantCandidate', () => {
  it('turns empty text into absent fields and the rate into a number', () => {
    const candidate = buildRestaurantCandidate({ ...EMPTY_FORM_VALUES, name: 'X', slug: '  ', phone: '', exchangeRate: ' 36.5 ', arDishesLimit: '' });

    expect(candidate).toMatchObject({ slug: undefined, phone: undefined, exchangeRate: 36.5, arDishesLimit: 0 });
  });

  it('leaves an empty rate absent (so the schema says it is required) and garbage as NaN', () => {
    expect(buildRestaurantCandidate({ ...EMPTY_FORM_VALUES, exchangeRate: '' }).exchangeRate).toBeUndefined();
    expect(buildRestaurantCandidate({ ...EMPTY_FORM_VALUES, exchangeRate: 'abc' }).exchangeRate).toBeNaN();
  });
});

describe('toUpdateArgs (I1 regression)', () => {
  it('clears emptied optionals with null, keeps an absent slug absent and never sends isActive', () => {
    const args = toUpdateArgs({ name: 'La Terraza', currency: 'NIO', supportedCurrencies: ['NIO'], exchangeRate: 1 });

    expect(args).toMatchObject({ logoUrl: null, coverImageUrl: null, address: null, city: null, country: null, phone: null });
    expect(args).not.toHaveProperty('slug');
    expect(args).not.toHaveProperty('isActive');
  });
});

describe('getFirstErrorField / buildFormContext', () => {
  it('follows the visual order of the form', () => {
    expect(getFirstErrorField({ 'owner.email': 'x', exchangeRate: 'y' })).toBe('exchangeRate');
  });

  it('keeps the submitted values over the initial ones, with the field errors', () => {
    const submitted = { ...EMPTY_FORM_VALUES, name: 'Typed' };
    const context = buildFormContext(submitted, { ...EMPTY_FORM_VALUES, name: 'Saved' }, { data: { ok: false, fieldErrors: { name: 'x' } } });

    expect(context).toEqual({ values: submitted, errors: { name: 'x' }, alertMessage: undefined });
  });

  it('shows the failure message, or the generic one for a thrown error', () => {
    expect(buildFormContext(undefined, EMPTY_FORM_VALUES, { data: { ok: false, fieldErrors: {}, message: 'Restaurante no encontrado' } }).alertMessage).toBe(
      'Restaurante no encontrado',
    );
    expect(buildFormContext(undefined, EMPTY_FORM_VALUES, { error: new Error('x') }).alertMessage).toBe(FORM_ERROR_MESSAGES.SAVE_FAILED);
    expect(buildFormContext(undefined, EMPTY_FORM_VALUES, { data: { ok: true } }).alertMessage).toBeUndefined();
  });
});
