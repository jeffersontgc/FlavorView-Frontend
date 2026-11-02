import { z } from 'astro/zod';
import { CATEGORY_ICONS } from '../category-icons';
import { optionalDescription, requiredName } from './menu-fields';

// Mirrors CreateCategoryInput (web-be/src/categories/dto); the slug is generated from the name by the API
export const categorySchema = z.object({
  name: requiredName(),
  description: optionalDescription(),
  icon: z.enum(CATEGORY_ICONS).optional(),
});

export type CategoryData = z.output<typeof categorySchema>;
