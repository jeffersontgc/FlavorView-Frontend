import { z } from 'astro/zod';
import { validate as isUuid } from 'uuid';
import {
  MENU_SCHEMA_MESSAGES,
  moneySchema,
  optionalDescription,
  optionalHttpsUrl,
  optionalSlug,
  requiredName,
} from './menu-fields';
import { MODEL_URL_PATTERNS } from './model-url';

// Mirrors CreateDishInput / UpdateDishInput (web-be/src/dishes/dto) without the nested options
export const dishSchema = z.object({
  categoryUuid: z
    .string({ error: MENU_SCHEMA_MESSAGES.CATEGORY_REQUIRED })
    .refine((value) => isUuid(value), { error: MENU_SCHEMA_MESSAGES.CATEGORY_REQUIRED }),
  name: requiredName(),
  slug: optionalSlug(),
  description: optionalDescription(),
  price: moneySchema(),
  imageUrl: optionalHttpsUrl(),
  modelGlbUrl: optionalHttpsUrl({ pattern: MODEL_URL_PATTERNS.GLB, message: MENU_SCHEMA_MESSAGES.GLB_INVALID }),
  modelUsdzUrl: optionalHttpsUrl({ pattern: MODEL_URL_PATTERNS.USDZ, message: MENU_SCHEMA_MESSAGES.USDZ_INVALID }),
  isAvailable: z.boolean(),
});

export type DishData = z.output<typeof dishSchema>;
