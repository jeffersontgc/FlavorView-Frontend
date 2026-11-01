import { z } from 'astro/zod';
import { validate as isUuid } from 'uuid';
import {
  MENU_SCHEMA_MESSAGES,
  moneySchema,
  optionalDescription,
  optionalModelUrl,
  optionalSlug,
  photoUrl,
  photoUrlList,
  requiredName,
} from './menu-fields';
import { MODEL_URL_PATTERNS } from './model-url';

// Mirrors CreateDishInput / UpdateDishInput (web-be/src/dishes/dto) without the nested options.
// `filesBaseUrl`: our file storage, whose model and photo URLs are accepted even without https (development)
export const buildDishSchema = (filesBaseUrl?: string) =>
  z
    .object({
      categoryUuid: z
        .string({ error: MENU_SCHEMA_MESSAGES.CATEGORY_REQUIRED })
        .refine((value) => isUuid(value), { error: MENU_SCHEMA_MESSAGES.CATEGORY_REQUIRED }),
      name: requiredName(),
      slug: optionalSlug(),
      description: optionalDescription(),
      price: moneySchema(),
      // The main photo: one of imageUrls (the API makes the first one main when omitted)
      imageUrl: photoUrl(filesBaseUrl).optional(),
      imageUrls: photoUrlList(filesBaseUrl).default([]),
      modelGlbUrl: optionalModelUrl({ pattern: MODEL_URL_PATTERNS.GLB, message: MENU_SCHEMA_MESSAGES.GLB_INVALID }, filesBaseUrl),
      modelUsdzUrl: optionalModelUrl({ pattern: MODEL_URL_PATTERNS.USDZ, message: MENU_SCHEMA_MESSAGES.USDZ_INVALID }, filesBaseUrl),
      isAvailable: z.boolean(),
    })
    .refine(({ imageUrl, imageUrls }) => !imageUrl || imageUrls.length === 0 || imageUrls.includes(imageUrl), {
      path: ['imageUrl'],
      error: MENU_SCHEMA_MESSAGES.MAIN_PHOTO_MISSING,
    });

// https only: what any client without the storage config may send
export const dishSchema = buildDishSchema();

export type DishData = z.output<typeof dishSchema>;
