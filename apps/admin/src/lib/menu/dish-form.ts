import type { DishData } from '@flavorview/utils/schemas/dish.schema';
import { readFormText } from '@flavorview/utils/form-errors';
import type { DishDetail } from './load-studio';
import { emptyToUndefined, parseNumberField, readSwitch } from './form-values';
import {
  buildDishPhotoSlots,
  buildEmptyDishPhotoSlots,
  DISH_PHOTOS_FIELD,
  PHOTO_SLOT_FIELDS,
  readDishPhotoSlots,
  toDishPhotosCandidate,
  type DishPhotoSlots,
} from './dish-photos-form';
import { toMoneyInputValue } from './money';

export type DishFormValues = {
  categoryUuid: string;
  name: string;
  slug: string;
  description: string;
  price: string;
  photos: DishPhotoSlots;
  modelGlbUrl: string;
  modelUsdzUrl: string;
  isAvailable: boolean;
  // Edit only, hidden: the model the form was rendered with and the dish version, so an untouched model
  // is not sent (a scan applied meanwhile survives) and a dish changed meanwhile is not overwritten
  originalModelGlbUrl: string;
  originalModelUsdzUrl: string;
  expectedUpdatedAt: string;
};

// Visual order of the form: the first one with an error receives the focus
export const DISH_FIELD_ORDER = [
  'name',
  'price',
  'categoryUuid',
  'description',
  DISH_PHOTOS_FIELD,
  ...PHOTO_SLOT_FIELDS,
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
  photos: 'dish-photos',
  modelGlbUrl: 'dish-model-glb',
  modelUsdzUrl: 'dish-model-usdz',
  isAvailable: 'dish-available',
  slug: 'dish-slug',
  confirmModelRemoval: 'dish-confirm-model-removal',
} as const;

// Hidden fields of the edit form (not shown, not validated by the dish schema)
export const DISH_HIDDEN_FIELDS = {
  originalModelGlbUrl: 'originalModelGlbUrl',
  originalModelUsdzUrl: 'originalModelUsdzUrl',
  expectedUpdatedAt: 'expectedUpdatedAt',
  confirmModelRemoval: 'confirmModelRemoval',
} as const;

export const MODEL_REMOVAL_CONFIRMED_VALUE = 'true';

export const MODEL_REMOVAL_DIALOG_ID = 'dish-model-removal-dialog';

export const buildEmptyDishValues = (categoryUuid: string): DishFormValues => ({
  categoryUuid,
  name: '',
  slug: '',
  description: '',
  price: '',
  photos: buildEmptyDishPhotoSlots(),
  modelGlbUrl: '',
  modelUsdzUrl: '',
  isAvailable: true,
  originalModelGlbUrl: '',
  originalModelUsdzUrl: '',
  expectedUpdatedAt: '',
});

export const readDishFormValues = (formData: FormData): DishFormValues => ({
  categoryUuid: readFormText(formData, 'categoryUuid'),
  name: readFormText(formData, 'name'),
  slug: readFormText(formData, 'slug'),
  description: readFormText(formData, 'description'),
  price: readFormText(formData, 'price'),
  photos: readDishPhotoSlots(formData),
  modelGlbUrl: readFormText(formData, 'modelGlbUrl'),
  modelUsdzUrl: readFormText(formData, 'modelUsdzUrl'),
  isAvailable: readSwitch(formData, 'isAvailable'),
  originalModelGlbUrl: readFormText(formData, DISH_HIDDEN_FIELDS.originalModelGlbUrl),
  originalModelUsdzUrl: readFormText(formData, DISH_HIDDEN_FIELDS.originalModelUsdzUrl),
  expectedUpdatedAt: readFormText(formData, DISH_HIDDEN_FIELDS.expectedUpdatedAt),
});

export const toDishFormValues = (dish: DishDetail): DishFormValues => ({
  categoryUuid: dish.category?.uuid ?? '',
  name: dish.name,
  slug: dish.slug,
  description: dish.description ?? '',
  price: toMoneyInputValue(dish.price),
  photos: buildDishPhotoSlots(dish.imageUrls, dish.imageUrl ?? null),
  modelGlbUrl: dish.modelGlbUrl ?? '',
  modelUsdzUrl: dish.modelUsdzUrl ?? '',
  isAvailable: dish.isAvailable,
  originalModelGlbUrl: dish.modelGlbUrl ?? '',
  originalModelUsdzUrl: dish.modelUsdzUrl ?? '',
  expectedUpdatedAt: String(dish.updatedAt),
});

export const buildDishCandidate = (values: DishFormValues) => {
  const { imageUrl, imageUrls } = toDishPhotosCandidate(values.photos);
  return {
    categoryUuid: values.categoryUuid,
    name: values.name,
    slug: emptyToUndefined(values.slug),
    description: emptyToUndefined(values.description),
    price: parseNumberField(values.price),
    imageUrl,
    imageUrls,
    modelGlbUrl: emptyToUndefined(values.modelGlbUrl),
    modelUsdzUrl: emptyToUndefined(values.modelUsdzUrl),
    isAvailable: values.isAvailable,
  };
};

const trimToNull = (url: string | undefined): string | null => url?.trim() || null;

// A model field the owner left as it was rendered is not sent at all: the API keeps what it has now
const pickChangedModelUrl = <TField extends 'modelGlbUrl' | 'modelUsdzUrl'>(
  field: TField,
  submitted: string | undefined,
  original: string,
): Partial<Record<TField, string | null>> => {
  const next = trimToNull(submitted);
  return next === trimToNull(original) ? {} : ({ [field]: next } as Record<TField, string | null>);
};

// The owner emptied both model fields of a dish that had a model: its 3D slot is about to be freed
export const isRemovingModel = (values: DishFormValues): boolean =>
  Boolean(trimToNull(values.originalModelGlbUrl) || trimToNull(values.originalModelUsdzUrl)) &&
  !trimToNull(values.modelGlbUrl) &&
  !trimToNull(values.modelUsdzUrl);

export const isModelRemovalConfirmed = (formData: FormData): boolean =>
  readFormText(formData, DISH_HIDDEN_FIELDS.confirmModelRemoval) === MODEL_REMOVAL_CONFIRMED_VALUE;

/**
 * Emptied optional fields are sent as null so they are cleared; the slug can only be changed, not cleared.
 * The model URLs go only when the owner changed them, and the version the form started from goes along
 */
export const toDishUpdateArgs = (data: DishData, values: DishFormValues) => {
  const { modelGlbUrl, modelUsdzUrl, ...rest } = data;
  return {
    ...rest,
    description: data.description ?? null,
    imageUrl: data.imageUrl ?? null,
    imageUrls: data.imageUrls,
    ...pickChangedModelUrl('modelGlbUrl', modelGlbUrl, values.originalModelGlbUrl),
    ...pickChangedModelUrl('modelUsdzUrl', modelUsdzUrl, values.originalModelUsdzUrl),
    ...(values.expectedUpdatedAt ? { expectedUpdatedAt: values.expectedUpdatedAt } : {}),
  };
};
