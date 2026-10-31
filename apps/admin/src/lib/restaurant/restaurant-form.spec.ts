import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { ownerBrandSchema, ownerRestaurantDetailsSchema, RESTAURANT_SCHEMA_MESSAGES } from '@flavorview/utils/schemas/restaurant.schema';
import { buildExchangeExample, EMPTY_EXCHANGE_EXAMPLE } from './exchange-example';
import { RESTAURANT_ERROR_MESSAGES, restaurantErrors, toRestaurantLoadError } from './restaurant-errors';
import {
  buildBrandCandidate,
  buildDetailsCandidate,
  readDetailsFormValues,
  readSlugChange,
  toBrandUpdateArgs,
  toDetailsUpdateArgs,
} from './restaurant-form';

const formWith = (fields: Record<string, string | string[]>): FormData => {
  const formData = new FormData();
  Object.entries(fields).forEach(([name, value]) => [value].flat().forEach((entry) => formData.append(name, entry)));
  return formData;
};

describe('details form → schema', () => {
  it('reads both accepted currencies and the rate as a number', () => {
    const values = readDetailsFormValues(formWith({ name: 'La Terraza', currency: 'NIO', supportedCurrencies: ['NIO', 'USD'], exchangeRate: '36.62' }));
    const result = ownerRestaurantDetailsSchema.safeParse(buildDetailsCandidate(values));

    expect(result.data).toEqual({ name: 'La Terraza', currency: 'NIO', supportedCurrencies: ['NIO', 'USD'], exchangeRate: 36.62 });
  });

  it('refuses an emptied exchange rate instead of keeping the old one', () => {
    const values = readDetailsFormValues(formWith({ name: 'La Terraza', currency: 'NIO', supportedCurrencies: 'NIO', exchangeRate: '' }));
    const result = ownerRestaurantDetailsSchema.safeParse(buildDetailsCandidate(values));

    expect(result.error?.issues.find(({ path }) => path[0] === 'exchangeRate')?.message).toBe(RESTAURANT_SCHEMA_MESSAGES.EXCHANGE_RATE_INVALID);
  });

  it('clears emptied optional fields with null', () => {
    expect(toDetailsUpdateArgs({ name: 'La Terraza' })).toMatchObject({ phone: null, address: null, city: null, country: null, coverImageUrl: null });
  });
});

describe('brand form', () => {
  it('sends an emptied color and logo as null (default color, QR without logo)', () => {
    const data = ownerBrandSchema.parse(buildBrandCandidate({ brandColor: ' ', logoUrl: '' }));

    expect(toBrandUpdateArgs(data)).toEqual({ brandColor: null, logoUrl: null });
  });

  it('refuses a color that is not #RRGGBB', () => {
    expect(ownerBrandSchema.safeParse(buildBrandCandidate({ brandColor: 'red', logoUrl: '' })).success).toBe(false);
  });
});

describe('readSlugChange (the slug-change confirm rule)', () => {
  it('asks for confirmation when the slug changes', () => {
    expect(readSlugChange(formWith({}), 'terraza-nueva', 'la-terraza')).toEqual({ hasChanged: true, isConfirmed: false });
  });

  it('accepts a change confirmed in the dialog or the checkbox', () => {
    expect(readSlugChange(formWith({ confirmSlugChange: 'true' }), 'terraza-nueva', 'la-terraza')).toEqual({
      hasChanged: true,
      isConfirmed: true,
    });
  });

  it('needs no confirmation when the slug stays the same', () => {
    expect(readSlugChange(formWith({}), 'la-terraza', 'la-terraza').hasChanged).toBe(false);
  });

  it('does not take any other value as a confirmation', () => {
    expect(readSlugChange(formWith({ confirmSlugChange: 'on' }), 'b', 'a').isConfirmed).toBe(false);
  });

  it('compares with the saved slug, not a posted currentSlug (a stale or forged form cannot skip the confirm)', () => {
    expect(readSlugChange(formWith({ currentSlug: 'terraza-nueva' }), 'terraza-nueva', 'la-terraza')).toEqual({
      hasChanged: true,
      isConfirmed: false,
    });
  });
});

describe('buildExchangeExample', () => {
  it('shows one unit of the secondary currency in the main one', () => {
    expect(buildExchangeExample({ currency: 'NIO', supportedCurrencies: ['NIO', 'USD'], exchangeRate: '36.62' })).toBe('1 US$ = C$ 36.62');
    expect(buildExchangeExample({ currency: 'USD', supportedCurrencies: ['USD', 'NIO'], exchangeRate: '0.0273' })).toBe('1 C$ = US$ 0.0273');
  });

  it.each([
    [{ currency: 'NIO', supportedCurrencies: ['NIO'], exchangeRate: '36.62' }],
    [{ currency: 'NIO', supportedCurrencies: ['NIO', 'USD'], exchangeRate: '' }],
    [{ currency: 'NIO', supportedCurrencies: ['NIO', 'USD'], exchangeRate: '0' }],
    [{ currency: 'NIO', supportedCurrencies: ['NIO', 'USD'], exchangeRate: 'abc' }],
    [{ currency: 'EUR', supportedCurrencies: ['EUR', 'USD'], exchangeRate: '1.1' }],
    [{ currency: 'NIO', supportedCurrencies: ['NIO', 'toString'], exchangeRate: '1.1' }],
  ])('shows the hint until there are two currencies and a positive rate: %o', (input) => {
    expect(buildExchangeExample(input)).toBe(EMPTY_EXCHANGE_EXAMPLE);
  });
});

describe('restaurant errors', () => {
  it('puts a taken slug under the slug field', () => {
    expect(restaurantErrors.toApiFailure(new ApiError('Slug already in use by another restaurant', 'CONFLICT'))).toEqual({
      ok: false,
      fieldErrors: { slug: RESTAURANT_ERROR_MESSAGES.SLUG_TAKEN },
    });
  });

  it('only shows a network message when loading fails', () => {
    expect(toRestaurantLoadError(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'))).toBe('No se pudo conectar con el servidor');
    expect(toRestaurantLoadError(new ApiError('SQL error', 'INTERNAL_SERVER_ERROR'))).toBe(RESTAURANT_ERROR_MESSAGES.LOAD_FAILED);
  });
});
