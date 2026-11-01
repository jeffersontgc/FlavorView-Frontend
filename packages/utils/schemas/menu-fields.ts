import { z } from 'astro/zod';
import { isAllowedModelUrl, isAllowedPhotoUrl } from './model-url';

// Same limits as the API (web-be/src/utils/constants.ts: COLUMN_LENGTH, MONEY_MAX, DISH_LIMITS)
export const MENU_LIMITS = {
  NAME_MAX: 150,
  SLUG_MAX: 160,
  URL_MAX: 2048,
  MONEY_MAX: 9_999_999_999.99,
  MONEY_DECIMALS: 2,
  SELECTIONS_MAX: 50,
  OPTIONS_PER_DISH: 20,
  ITEMS_PER_OPTION: 50,
  PHOTOS_PER_DISH: 5,
} as const;

export const MENU_SCHEMA_MESSAGES = {
  REQUIRED: 'Este campo es obligatorio',
  NAME_TOO_LONG: `Máximo ${MENU_LIMITS.NAME_MAX} caracteres`,
  SLUG_INVALID: 'Usa solo minúsculas, números y guiones, sin guiones al inicio ni al final',
  SLUG_TOO_LONG: `Máximo ${MENU_LIMITS.SLUG_MAX} caracteres`,
  URL_INVALID: 'Ingresa una URL que empiece con https://',
  URL_TOO_LONG: `Máximo ${MENU_LIMITS.URL_MAX} caracteres`,
  GLB_INVALID: 'El enlace debe apuntar a un archivo .glb',
  USDZ_INVALID: 'El enlace debe apuntar a un archivo .usdz',
  PRICE_INVALID: 'Ingresa un precio válido',
  PRICE_NEGATIVE: 'El precio no puede ser negativo',
  PRICE_TOO_HIGH: 'El precio es demasiado alto',
  PRICE_DECIMALS: `Usa como máximo ${MENU_LIMITS.MONEY_DECIMALS} decimales`,
  CATEGORY_REQUIRED: 'Elige una categoría',
  SELECTIONS_INVALID: 'Ingresa un número entero',
  SELECTIONS_NEGATIVE: 'No puede ser negativo',
  SELECTIONS_TOO_HIGH: `Máximo ${MENU_LIMITS.SELECTIONS_MAX}`,
  MAX_BELOW_ONE: 'El máximo debe ser al menos 1',
  MIN_ABOVE_MAX: 'El mínimo no puede ser mayor que el máximo',
  REQUIRED_WITHOUT_MIN: 'Una opción obligatoria pide al menos 1 selección',
  MIN_WITHOUT_REQUIRED: 'Para pedir un mínimo, marca la opción como obligatoria',
  PHOTOS_TOO_MANY: `Máximo ${MENU_LIMITS.PHOTOS_PER_DISH} fotos`,
  PHOTO_DUPLICATE: 'Esta foto ya está en la lista',
  MAIN_PHOTO_MISSING: 'La foto principal debe ser una de las fotos del plato',
} as const;

const MESSAGES = MENU_SCHEMA_MESSAGES;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// A 3D model: https, or a file of our own storage (scan models are http on localhost in development)
export const optionalModelUrl = (filePattern: { pattern: RegExp; message: string }, filesBaseUrl?: string) =>
  z
    .url({ protocol: /^https?$/, error: MESSAGES.URL_INVALID })
    .max(MENU_LIMITS.URL_MAX, { error: MESSAGES.URL_TOO_LONG })
    .refine((value) => isAllowedModelUrl(value, filesBaseUrl), { error: MESSAGES.URL_INVALID })
    .regex(filePattern.pattern, { error: filePattern.message })
    .optional();

// Plain decimal notation with up to 2 decimals, the scale of the money columns
const MONEY_PATTERN = /^\d+(?:\.\d{1,2})?$/;

export const requiredName = () =>
  z
    .string({ error: MESSAGES.REQUIRED })
    .trim()
    .min(1, { error: MESSAGES.REQUIRED })
    .max(MENU_LIMITS.NAME_MAX, { error: MESSAGES.NAME_TOO_LONG });

export const optionalSlug = () =>
  z
    .string()
    .trim()
    .max(MENU_LIMITS.SLUG_MAX, { error: MESSAGES.SLUG_TOO_LONG })
    .regex(SLUG_PATTERN, { error: MESSAGES.SLUG_INVALID })
    .optional();

export const optionalDescription = () => z.string().trim().optional();

// https only, like the API; `filePattern` narrows it to a file type (.glb, .usdz)
export const optionalHttpsUrl = (filePattern?: { pattern: RegExp; message: string }) => {
  const url = z
    .url({ protocol: /^https$/, error: MESSAGES.URL_INVALID })
    .max(MENU_LIMITS.URL_MAX, { error: MESSAGES.URL_TOO_LONG });
  return (filePattern ? url.regex(filePattern.pattern, { error: filePattern.message }) : url).optional();
};

// Prices are stored as numeric(12, 2) in the main currency
export const moneySchema = () =>
  z
    .number({ error: MESSAGES.PRICE_INVALID })
    .min(0, { error: MESSAGES.PRICE_NEGATIVE })
    .max(MENU_LIMITS.MONEY_MAX, { error: MESSAGES.PRICE_TOO_HIGH })
    .refine((amount) => MONEY_PATTERN.test(String(amount)), { error: MESSAGES.PRICE_DECIMALS });

// A dish photo: https, or a file of our own storage (http on localhost in development), like the API
export const photoUrl = (filesBaseUrl?: string) =>
  z
    .url({ protocol: /^https?$/, error: MESSAGES.URL_INVALID })
    .max(MENU_LIMITS.URL_MAX, { error: MESSAGES.URL_TOO_LONG })
    .refine((value) => isAllowedPhotoUrl(value, filesBaseUrl), { error: MESSAGES.URL_INVALID });

// The gallery in order: at most PHOTOS_PER_DISH, a repeated photo is marked on its second appearance
export const photoUrlList = (filesBaseUrl?: string) =>
  z
    .array(photoUrl(filesBaseUrl))
    .max(MENU_LIMITS.PHOTOS_PER_DISH, { error: MESSAGES.PHOTOS_TOO_MANY })
    .superRefine((urls, context) => {
      urls.forEach((url, index) => {
        if (urls.indexOf(url) !== index) context.addIssue({ code: 'custom', path: [index], message: MESSAGES.PHOTO_DUPLICATE });
      });
    });
