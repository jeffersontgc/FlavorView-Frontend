import type { DishData } from '@flavorview/utils/schemas/dish.schema';
import { readFormText } from '@flavorview/utils/form-errors';
import type { DishDetail } from './load-studio';
import { emptyToUndefined, parseNumberField, readSwitch } from './form-values';
import { toMoneyInputValue } from './money';

export type DishFormValues = {
  categoryUuid: string;
  name: string;
  slug: string;
  description: string;
  price: string;
  imageUrl: string;
  modelGlbUrl: string;
  modelUsdzUrl: string;
  isAvailable: boolean;
};

// Visual order of the form: the first one with an error receives the focus
export const DISH_FIELD_ORDER = [
  'name',
  'price',
  'categoryUuid',
  'description',
  'imageUrl',
  'modelGlbUrl',
  'modelUsdzUrl',
  'isAvailable',
  'slug',
] as const;

// One dish form per page: the viewer and the conversion script find its fields by these ids
export const DISH_FIELD_IDS = {
  name: 'dish-name',
  price: 'dish-price',
  convertedPrice: 'dish-price-converted',
  categoryUuid: 'dish-category',
  description: 'dish-description',
  imageUrl: 'dish-image-url',
  modelGlbUrl: 'dish-model-glb',
  modelUsdzUrl: 'dish-model-usdz',
  isAvailable: 'dish-available',
  slug: 'dish-slug',
} as const;

export const buildEmptyDishValues =(categoryUuid: string): DishFormValues => ({
  categoryUuid,
  name: '',
  slug: '',
  description: '',
  price: '',
  imageUrl: '',
  modelGlbUrl: '',
  modelUsdzUrl: '',
  isAvailable: true,
});

export const readDishFormValues = (formData: FormData): DishFormValues => ({
  categoryUuid: readFormText(formData, 'categoryUuid'),
  name: readFormText(formData, 'name'),
  slug: readFormText(formData, 'slug'),
  description: readFormText(formData, 'description'),
  price: readFormText(formData, 'price'),
  imageUrl: readFormText(formData, 'imageUrl'),
  modelGlbUrl: readFormText(formData, 'modelGlbUrl'),
  modelUsdzUrl: readFormText(formData, 'modelUsdzUrl'),
  isAvailable: readSwitch(formData, 'isAvailable'),
});

export const toDishFormValues = (dish: DishDetail): DishFormValues => ({
  categoryUuid: dish.category?.uuid ?? '',
  name: dish.name,
  slug: dish.slug,
  description: dish.description ?? '',
  price: toMoneyInputValue(dish.price),
  imageUrl: dish.imageUrl ?? '',
  modelGlbUrl: dish.modelGlbUrl ?? '',
  modelUsdzUrl: dish.modelUsdzUrl ?? '',
  isAvailable: dish.isAvailable,
});

export const buildDishCandidate = (values: DishFormValues) => ({
  categoryUuid: values.categoryUuid,
  name: values.name,
  slug: emptyToUndefined(values.slug),
  description: emptyToUndefined(values.description),
  price: parseNumberField(values.price),
  imageUrl: emptyToUndefined(values.imageUrl),
  modelGlbUrl: emptyToUndefined(values.modelGlbUrl),
  modelUsdzUrl: emptyToUndefined(values.modelUsdzUrl),
  isAvailable: values.isAvailable,
});

// Emptied optional fields are sent as null so they are cleared; the slug can only be changed, not cleared
export const toDishUpdateArgs = (data: DishData) => ({
  ...data,
  description: data.description ?? null,
  imageUrl: data.imageUrl ?? null,
  modelGlbUrl: data.modelGlbUrl ?? null,
  modelUsdzUrl: data.modelUsdzUrl ?? null,
});
