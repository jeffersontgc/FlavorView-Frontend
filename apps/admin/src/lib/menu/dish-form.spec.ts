import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { buildDishSchema } from '@flavorview/utils/schemas/dish.schema';
import {
  buildDishCandidate,
  isModelRemovalConfirmed,
  isRemovingModel,
  readDishFormValues,
  toDishFormValues,
  toDishUpdateArgs,
  type DishFormValues,
} from './dish-form';
import { DISH_PHOTO_FORM_NAMES } from './dish-photos-form';
import type { DishDetail } from './load-studio';
import { dishErrors, MENU_ERROR_MESSAGES } from './menu-errors';

const CATEGORY_UUID = '8b7a6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d';
const FILES_URL = 'http://localhost:3000/files';
const APPLIED_GLB = `${FILES_URL}/scans/abc/model.glb`;
const APPLIED_USDZ = `${FILES_URL}/scans/abc/model.usdz`;
const RENDERED_AT = '2026-10-31T10:00:00.000Z';

const DISH: DishDetail = {
  uuid: '7d6c5b4a-3f2e-4d1c-9b0a-8f7e6d5c4b3a',
  name: 'Tacos',
  slug: 'tacos',
  description: null,
  price: 120,
  imageUrl: null,
  imageUrls: [],
  modelGlbUrl: null,
  modelUsdzUrl: null,
  arSlotConsumed: false,
  isAvailable: true,
  sortOrder: 1,
  updatedAt: RENDERED_AT,
  category: { uuid: CATEGORY_UUID },
  options: [],
};

const formFrom = (values: DishFormValues, extra: Record<string, string> = {}): FormData => {
  const formData = new FormData();
  const { photos, ...fields } = values;
  Object.entries(fields).forEach(([name, value]) => {
    if (typeof value === 'string') formData.append(name, value);
    else if (value) formData.append(name, 'true');
  });
  photos.slots.forEach(({ key, url }) => {
    formData.append(DISH_PHOTO_FORM_NAMES.key, key);
    formData.append(DISH_PHOTO_FORM_NAMES.url, url);
  });
  formData.set(DISH_PHOTO_FORM_NAMES.main, photos.mainKey);
  Object.entries(extra).forEach(([name, value]) => formData.set(name, value));
  return formData;
};

// What the update action sends for a form posted with these values
const toArgs = (values: DishFormValues) => {
  const parsed = buildDishSchema(FILES_URL).parse(buildDishCandidate(values));
  return toDishUpdateArgs(parsed, values);
};

describe('dish form (stale form, applied model)', () => {
  it('untouched model fields are not sent on update', () => {
    // The desktop form was rendered before the phone applied a scan: its model fields are empty
    const values = readDishFormValues(formFrom({ ...toDishFormValues(DISH), price: '150' }));

    const args = toArgs(values);

    expect(args).not.toHaveProperty('modelGlbUrl');
    expect(args).not.toHaveProperty('modelUsdzUrl');
    expect(args).toMatchObject({ price: 150, expectedUpdatedAt: RENDERED_AT });
  });

  it('keeps an applied model untouched on another edit', () => {
    const withModel = toDishFormValues({ ...DISH, modelGlbUrl: APPLIED_GLB, modelUsdzUrl: APPLIED_USDZ });

    const args = toArgs(readDishFormValues(formFrom({ ...withModel, name: 'Tacos al pastor' })));

    expect(args).not.toHaveProperty('modelGlbUrl');
    expect(args).not.toHaveProperty('modelUsdzUrl');
  });

  it('sends only the model field the owner changed, and null for one they emptied', () => {
    const withModel = toDishFormValues({ ...DISH, modelGlbUrl: APPLIED_GLB, modelUsdzUrl: APPLIED_USDZ });

    const changed = toArgs({ ...withModel, modelGlbUrl: 'https://cdn.example.com/new.glb' });
    const emptied = toArgs({ ...withModel, modelUsdzUrl: '' });

    expect(changed).toMatchObject({ modelGlbUrl: 'https://cdn.example.com/new.glb' });
    expect(changed).not.toHaveProperty('modelUsdzUrl');
    expect(emptied).toMatchObject({ modelUsdzUrl: null });
    expect(emptied).not.toHaveProperty('modelGlbUrl');
  });

  it('sends no version for a form without one (the API then skips the check)', () => {
    expect(toArgs({ ...toDishFormValues(DISH), expectedUpdatedAt: '' })).not.toHaveProperty('expectedUpdatedAt');
  });
});

describe('dish form (model removal confirmation)', () => {
  const withModel = toDishFormValues({ ...DISH, modelGlbUrl: APPLIED_GLB, modelUsdzUrl: APPLIED_USDZ });

  it('treats emptying both fields of a dish that has a model as a removal', () => {
    expect(isRemovingModel({ ...withModel, modelGlbUrl: ' ', modelUsdzUrl: '' })).toBe(true);
  });

  it('is no removal when one file stays, or when the dish had no model', () => {
    expect(isRemovingModel({ ...withModel, modelGlbUrl: '' })).toBe(false);
    expect(isRemovingModel(toDishFormValues(DISH))).toBe(false);
  });

  it('needs the exact confirmation value', () => {
    expect(isModelRemovalConfirmed(formFrom(withModel, { confirmModelRemoval: 'true' }))).toBe(true);
    expect(isModelRemovalConfirmed(formFrom(withModel, { confirmModelRemoval: 'on' }))).toBe(false);
    expect(isModelRemovalConfirmed(formFrom(withModel))).toBe(false);
  });
});

describe('dish form (dish changed while editing)', () => {
  it('shows the reload alert, with no field error, so the form keeps what the owner typed', () => {
    const failure = dishErrors.toApiFailure(new ApiError('The dish changed since it was read', 'CONFLICT', 200));

    expect(failure).toEqual({
      ok: false,
      fieldErrors: {},
      message: 'Este plato cambió mientras lo editabas. Recarga para ver los cambios.',
    });
    expect(failure.message).toBe(MENU_ERROR_MESSAGES.DISH_CHANGED);
  });
});
