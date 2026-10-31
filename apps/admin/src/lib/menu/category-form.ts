import type { CategoryData } from '@flavorview/utils/schemas/category.schema';
import { readFormText } from '@flavorview/utils/form-errors';
import type { StudioCategory } from './load-studio';
import { emptyToUndefined } from './form-values';

export type CategoryFormValues = { name: string; description: string };

export const CATEGORY_FIELD_ORDER = ['name', 'description'] as const;

export const EMPTY_CATEGORY_VALUES: CategoryFormValues = { name: '', description: '' };

export const readCategoryFormValues = (formData: FormData): CategoryFormValues => ({
  name: readFormText(formData, 'name'),
  description: readFormText(formData, 'description'),
});

export const toCategoryFormValues = (category: StudioCategory): CategoryFormValues => ({
  name: category.name,
  description: category.description ?? '',
});

export const buildCategoryCandidate = (values: CategoryFormValues) => ({
  name: values.name,
  description: emptyToUndefined(values.description),
});

// An emptied description is sent as null so it is cleared
export const toCategoryUpdateArgs = (data: CategoryData) => ({ ...data, description: data.description ?? null });
