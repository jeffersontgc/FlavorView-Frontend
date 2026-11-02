import type { CategoryData } from '@flavorview/utils/schemas/category.schema';
import { readFormText } from '@flavorview/utils/form-errors';
import type { StudioCategory } from './load-studio';
import { emptyToUndefined } from './form-values';

export const CATEGORY_ICON_FIELD_NAME = 'icon';

export type CategoryFormValues = { name: string; description: string; icon: string };

export const CATEGORY_FIELD_ORDER = ['name', 'description', 'icon'] as const;

export const EMPTY_CATEGORY_VALUES: CategoryFormValues = { name: '', description: '', icon: '' };

export const readCategoryFormValues = (formData: FormData): CategoryFormValues => ({
  name: readFormText(formData, 'name'),
  description: readFormText(formData, 'description'),
  icon: readFormText(formData, CATEGORY_ICON_FIELD_NAME),
});

export const toCategoryFormValues = (category: StudioCategory): CategoryFormValues => ({
  name: category.name,
  description: category.description ?? '',
  icon: category.icon ?? '',
});

export const buildCategoryCandidate = (values: CategoryFormValues) => ({
  name: values.name,
  description: emptyToUndefined(values.description),
  icon: emptyToUndefined(values.icon),
});

// An emptied description or icon is sent as null so it is cleared
export const toCategoryUpdateArgs = (data: CategoryData) => ({
  ...data,
  description: data.description ?? null,
  icon: data.icon ?? null,
});
