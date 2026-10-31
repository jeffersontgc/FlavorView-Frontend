import { describe, expect, it } from 'vitest';
import { isBrandColor } from './brand-color';
import {
  createRestaurantSchema,
  ownerBrandSchema,
  ownerRestaurantDetailsSchema,
  ownerSlugSchema,
  RESTAURANT_SCHEMA_MESSAGES as MESSAGES,
  restaurantFieldsSchema,
} from './restaurant.schema';

const VALID_FIELDS = {
  name: 'La Terraza',
  currency: 'NIO',
  supportedCurrencies: ['NIO', 'USD'],
  exchangeRate: 36.62,
};

const VALID_OWNER = { firstName: 'Ana', lastName: 'López', email: ' Ana@Restaurante.TEST ', password: 'Segura12345A' };

const fieldError = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }, field: string) =>
  result.error?.issues.find(({ path }) => path.join('.') === field)?.message;

describe('restaurantFieldsSchema (create and edit in the console)', () => {
  it('accepts a valid restaurant and defaults the 3D access to off', () => {
    const result = restaurantFieldsSchema.safeParse(VALID_FIELDS);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({ arDishesActive: false, arDishesLimit: 0 });
  });

  it('refuses an empty exchange rate instead of dropping it (I2 regression)', () => {
    const { exchangeRate: _omitted, ...withoutRate } = VALID_FIELDS;

    expect(fieldError(restaurantFieldsSchema.safeParse(withoutRate), 'exchangeRate')).toBe(MESSAGES.EXCHANGE_RATE_INVALID);
  });

  it('keeps an empty slug optional', () => {
    expect(restaurantFieldsSchema.safeParse({ ...VALID_FIELDS, slug: undefined }).success).toBe(true);
  });

  it.each([
    [{ exchangeRate: 0 }, 'exchangeRate', MESSAGES.EXCHANGE_RATE_NOT_POSITIVE],
    [{ exchangeRate: 36.12345 }, 'exchangeRate', MESSAGES.EXCHANGE_RATE_DECIMALS],
    [{ exchangeRate: 100_000_000 }, 'exchangeRate', MESSAGES.EXCHANGE_RATE_TOO_HIGH],
    [{ currency: 'EUR' }, 'currency', MESSAGES.CURRENCY_INVALID],
    [{ supportedCurrencies: [] }, 'supportedCurrencies', MESSAGES.SUPPORTED_CURRENCIES_EMPTY],
    [{ supportedCurrencies: ['NIO', 'NIO'] }, 'supportedCurrencies', MESSAGES.SUPPORTED_CURRENCIES_DUPLICATED],
    [{ currency: 'USD', supportedCurrencies: ['NIO'] }, 'supportedCurrencies', MESSAGES.MAIN_CURRENCY_NOT_SUPPORTED],
    [{ slug: 'La Terraza' }, 'slug', MESSAGES.SLUG_INVALID],
    [{ logoUrl: 'http://cdn.example.com/logo.png' }, 'logoUrl', MESSAGES.URL_INVALID],
    [{ arDishesLimit: 501 }, 'arDishesLimit', MESSAGES.AR_DISHES_LIMIT_INVALID],
    [{ arDishesLimit: 2.5 }, 'arDishesLimit', MESSAGES.AR_DISHES_LIMIT_INVALID],
  ])('rejects %o on %s', (overrides, field, message) => {
    expect(fieldError(restaurantFieldsSchema.safeParse({ ...VALID_FIELDS, ...overrides }), field)).toBe(message);
  });
});

describe('createRestaurantSchema', () => {
  it('normalizes the owner email', () => {
    expect(createRestaurantSchema.safeParse({ ...VALID_FIELDS, owner: VALID_OWNER }).data?.owner.email).toBe('ana@restaurante.test');
  });

  it.each([
    [{ password: 'Corta1' }, 'owner.password', MESSAGES.PASSWORD_TOO_SHORT],
    [{ password: 'sinmayusculas123' }, 'owner.password', MESSAGES.PASSWORD_WEAK],
    [{ email: 'no-es-correo' }, 'owner.email', MESSAGES.EMAIL_INVALID],
    [{ firstName: ' ' }, 'owner.firstName', MESSAGES.REQUIRED],
  ])('rejects the owner %o', (overrides, field, message) => {
    expect(fieldError(createRestaurantSchema.safeParse({ ...VALID_FIELDS, owner: { ...VALID_OWNER, ...overrides } }), field)).toBe(message);
  });
});

describe('owner forms (admin)', () => {
  it('never lets the owner details form change the 3D access or the slug', () => {
    const result = ownerRestaurantDetailsSchema.safeParse({ ...VALID_FIELDS, arDishesActive: true, arDishesLimit: 50, slug: 'otra' });

    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty('arDishesActive');
    expect(result.data).not.toHaveProperty('arDishesLimit');
    expect(result.data).not.toHaveProperty('slug');
  });

  it('checks the main currency on the owner details too', () => {
    expect(fieldError(ownerRestaurantDetailsSchema.safeParse({ ...VALID_FIELDS, currency: 'USD', supportedCurrencies: ['NIO'] }), 'supportedCurrencies')).toBe(
      MESSAGES.MAIN_CURRENCY_NOT_SUPPORTED,
    );
  });

  it.each([
    ['#B4441F', true],
    ['#b4441f', true],
    ['  #1F4E5F  ', true],
    ['B4441F', false],
    ['#B444', false],
    ['#GGGGGG', false],
    ['rgb(0,0,0)', false],
  ])('brand color "%s" valid: %s', (brandColor, isValid) => {
    expect(ownerBrandSchema.safeParse({ brandColor }).success).toBe(isValid);
  });

  it('accepts a brand without a color (the FlavorView default)', () => {
    expect(ownerBrandSchema.safeParse({}).success).toBe(true);
  });

  it('matches the pattern browser scripts use for the live preview', () => {
    expect(isBrandColor('#B4441F')).toBe(true);
    expect(isBrandColor(' #B4441F')).toBe(false);
  });

  it('never lets the slug be cleared: it is the address on the printed QR', () => {
    expect(fieldError(ownerSlugSchema.safeParse({ slug: '   ' }), 'slug')).toBe(MESSAGES.REQUIRED);
    expect(fieldError(ownerSlugSchema.safeParse({ slug: 'La-Terraza' }), 'slug')).toBe(MESSAGES.SLUG_INVALID);
    expect(ownerSlugSchema.safeParse({ slug: ' la-terraza ' }).data).toEqual({ slug: 'la-terraza' });
  });
});
