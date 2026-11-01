import { z } from 'astro/zod';
import { BRAND_COLOR_PATTERN } from './brand-color';
import { isAllowedPhotoUrl } from './model-url';

export const CURRENCIES = ['NIO', 'USD'] as const;

export const RESTAURANT_LIMITS = {
  NAME_MAX: 150,
  SLUG_MAX: 160,
  URL_MAX: 2048,
  LOCATION_MAX: 100,
  PHONE_MAX: 30,
  PERSON_NAME_MAX: 100,
  EMAIL_MAX: 255,
  PASSWORD_MIN: 12,
  PASSWORD_MAX: 72,
  EXCHANGE_RATE_MAX: 99_999_999.9999,
  AR_DISHES_LIMIT_MAX: 500,
} as const;

export const RESTAURANT_SCHEMA_MESSAGES = {
  REQUIRED: 'Este campo es obligatorio',
  NAME_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.NAME_MAX} caracteres`,
  SLUG_INVALID: 'Usa solo minúsculas, números y guiones, sin guiones al inicio ni al final',
  SLUG_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.SLUG_MAX} caracteres`,
  URL_INVALID: 'Ingresa una URL que empiece con https://',
  URL_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.URL_MAX} caracteres`,
  LOCATION_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.LOCATION_MAX} caracteres`,
  PHONE_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.PHONE_MAX} caracteres`,
  CURRENCY_INVALID: 'Elige una moneda válida',
  SUPPORTED_CURRENCIES_EMPTY: 'Elige al menos una moneda',
  SUPPORTED_CURRENCIES_DUPLICATED: 'No repitas monedas',
  MAIN_CURRENCY_NOT_SUPPORTED: 'La moneda principal debe estar entre las monedas aceptadas',
  EXCHANGE_RATE_INVALID: 'Ingresa un número válido',
  EXCHANGE_RATE_NOT_POSITIVE: 'La tasa debe ser mayor que 0',
  EXCHANGE_RATE_TOO_HIGH: 'La tasa es demasiado alta',
  EXCHANGE_RATE_DECIMALS: 'Usa como máximo 4 decimales',
  AR_DISHES_LIMIT_INVALID: `Ingresa un entero entre 0 y ${RESTAURANT_LIMITS.AR_DISHES_LIMIT_MAX}`,
  BRAND_COLOR_INVALID: 'Usa un color como #B4441F',
  PERSON_NAME_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.PERSON_NAME_MAX} caracteres`,
  EMAIL_INVALID: 'Ingresa un correo válido',
  EMAIL_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.EMAIL_MAX} caracteres`,
  PASSWORD_TOO_SHORT: `Mínimo ${RESTAURANT_LIMITS.PASSWORD_MIN} caracteres`,
  PASSWORD_TOO_LONG: `Máximo ${RESTAURANT_LIMITS.PASSWORD_MAX} caracteres`,
  PASSWORD_WEAK: 'Debe incluir una mayúscula, una minúscula y un número',
} as const;

const MESSAGES = RESTAURANT_SCHEMA_MESSAGES;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PASSWORD_COMPLEXITY_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
// Plain decimal notation with up to 4 decimals (String() never rounds the typed value)
const EXCHANGE_RATE_PATTERN = /^\d+(?:\.\d{1,4})?$/;

const requiredText = (maxLength: number, tooLongMessage: string) =>
  z
    .string({ error: MESSAGES.REQUIRED })
    .trim()
    .min(1, { error: MESSAGES.REQUIRED })
    .max(maxLength, { error: tooLongMessage });

const optionalText = (maxLength: number, tooLongMessage: string) =>
  z.string().trim().max(maxLength, { error: tooLongMessage }).optional();

// https, or an image of our own storage (filesBaseUrl: plain http on localhost in development), as the API checks
const optionalImageUrl = (filesBaseUrl: string | undefined) =>
  z
    .string()
    .max(RESTAURANT_LIMITS.URL_MAX, { error: MESSAGES.URL_TOO_LONG })
    .refine((url) => isAllowedPhotoUrl(url, filesBaseUrl), { error: MESSAGES.URL_INVALID })
    .optional();

const currencySchema = z.enum(CURRENCIES, { error: MESSAGES.CURRENCY_INVALID });

const exchangeRateSchema = z
  .number({ error: MESSAGES.EXCHANGE_RATE_INVALID })
  .positive({ error: MESSAGES.EXCHANGE_RATE_NOT_POSITIVE })
  .max(RESTAURANT_LIMITS.EXCHANGE_RATE_MAX, { error: MESSAGES.EXCHANGE_RATE_TOO_HIGH })
  .refine((rate) => EXCHANGE_RATE_PATTERN.test(String(rate)), { error: MESSAGES.EXCHANGE_RATE_DECIMALS });

const arDishesLimitSchema = z
  .number({ error: MESSAGES.AR_DISHES_LIMIT_INVALID })
  .int({ error: MESSAGES.AR_DISHES_LIMIT_INVALID })
  .min(0, { error: MESSAGES.AR_DISHES_LIMIT_INVALID })
  .max(RESTAURANT_LIMITS.AR_DISHES_LIMIT_MAX, { error: MESSAGES.AR_DISHES_LIMIT_INVALID });

const slugSchema = z
  .string()
  .trim()
  .max(RESTAURANT_LIMITS.SLUG_MAX, { error: MESSAGES.SLUG_TOO_LONG })
  .regex(SLUG_PATTERN, { error: MESSAGES.SLUG_INVALID });

const buildRestaurantFieldsObject = (filesBaseUrl?: string) =>
  z.object({
    name: requiredText(RESTAURANT_LIMITS.NAME_MAX, MESSAGES.NAME_TOO_LONG),
    slug: slugSchema.optional(),
    logoUrl: optionalImageUrl(filesBaseUrl),
    coverImageUrl: optionalImageUrl(filesBaseUrl),
    address: z.string().trim().optional(),
    city: optionalText(RESTAURANT_LIMITS.LOCATION_MAX, MESSAGES.LOCATION_TOO_LONG),
    country: optionalText(RESTAURANT_LIMITS.LOCATION_MAX, MESSAGES.LOCATION_TOO_LONG),
    phone: optionalText(RESTAURANT_LIMITS.PHONE_MAX, MESSAGES.PHONE_TOO_LONG),
    currency: currencySchema,
    supportedCurrencies: z
      .array(currencySchema)
      .min(1, { error: MESSAGES.SUPPORTED_CURRENCIES_EMPTY })
      .refine((currencies) => new Set(currencies).size === currencies.length, {
        error: MESSAGES.SUPPORTED_CURRENCIES_DUPLICATED,
      }),
    exchangeRate: exchangeRateSchema,
    // 3D (AR) dishes access: only root edits it, so the owner schemas below never pick it
    arDishesActive: z.boolean().default(false),
    arDishesLimit: arDishesLimitSchema.default(0),
  });

type CurrencyFields = { currency?: (typeof CURRENCIES)[number]; supportedCurrencies?: (typeof CURRENCIES)[number][] };

// The API rejects a main currency outside the accepted ones; the form says so before sending
const checkMainCurrencyIsSupported = (fields: CurrencyFields, context: z.RefinementCtx): void => {
  const { currency, supportedCurrencies } = fields;
  if (!currency || !supportedCurrencies?.length || supportedCurrencies.includes(currency)) return;
  context.addIssue({
    code: 'custom',
    path: ['supportedCurrencies'],
    message: MESSAGES.MAIN_CURRENCY_NOT_SUPPORTED,
  });
};

export const ownerSchema = z.object({
  firstName: requiredText(RESTAURANT_LIMITS.PERSON_NAME_MAX, MESSAGES.PERSON_NAME_TOO_LONG),
  lastName: requiredText(RESTAURANT_LIMITS.PERSON_NAME_MAX, MESSAGES.PERSON_NAME_TOO_LONG),
  email: z
    .string({ error: MESSAGES.REQUIRED })
    .trim()
    .toLowerCase()
    .min(1, { error: MESSAGES.REQUIRED })
    .max(RESTAURANT_LIMITS.EMAIL_MAX, { error: MESSAGES.EMAIL_TOO_LONG })
    .pipe(z.email({ error: MESSAGES.EMAIL_INVALID })),
  password: z
    .string({ error: MESSAGES.REQUIRED })
    .min(RESTAURANT_LIMITS.PASSWORD_MIN, { error: MESSAGES.PASSWORD_TOO_SHORT })
    .max(RESTAURANT_LIMITS.PASSWORD_MAX, { error: MESSAGES.PASSWORD_TOO_LONG })
    .regex(PASSWORD_COMPLEXITY_PATTERN, { error: MESSAGES.PASSWORD_WEAK }),
});

// filesBaseUrl (FLAVORVIEW_FILES_URL): uploaded logos and covers live there, http in development
export const buildRestaurantFieldsSchema = (filesBaseUrl?: string) =>
  buildRestaurantFieldsObject(filesBaseUrl).superRefine(checkMainCurrencyIsSupported);

export const buildCreateRestaurantSchema = (filesBaseUrl?: string) =>
  buildRestaurantFieldsObject(filesBaseUrl).extend({ owner: ownerSchema }).superRefine(checkMainCurrencyIsSupported);

export const restaurantFieldsSchema = buildRestaurantFieldsSchema();

export const createRestaurantSchema = buildCreateRestaurantSchema();

// Owner variants: the owner edits their own restaurant in independent forms that reuse the field schemas above
export const buildOwnerRestaurantDetailsSchema = (filesBaseUrl?: string) =>
  buildRestaurantFieldsObject(filesBaseUrl)
    .pick({
      name: true,
      phone: true,
      address: true,
      city: true,
      country: true,
      coverImageUrl: true,
      currency: true,
      supportedCurrencies: true,
      exchangeRate: true,
    })
    .superRefine(checkMainCurrencyIsSupported);

export const ownerRestaurantDetailsSchema = buildOwnerRestaurantDetailsSchema();

export const buildOwnerBrandSchema = (filesBaseUrl?: string) =>
  z.object({
    logoUrl: optionalImageUrl(filesBaseUrl),
    brandColor: z.string().trim().regex(BRAND_COLOR_PATTERN, { error: MESSAGES.BRAND_COLOR_INVALID }).optional(),
  });

export const ownerBrandSchema = buildOwnerBrandSchema();

// The slug cannot be cleared: it is the address printed on the QR codes
export const ownerSlugSchema = z.object({
  slug: z
    .string({ error: MESSAGES.REQUIRED })
    .trim()
    .min(1, { error: MESSAGES.REQUIRED })
    .pipe(slugSchema),
});

export type CreateRestaurantData = z.output<typeof createRestaurantSchema>;
