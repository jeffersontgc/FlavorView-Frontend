import { ActionError } from 'astro:actions';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { categorySchema } from '@flavorview/utils/schemas/category.schema';
import { buildDishSchema } from '@flavorview/utils/schemas/dish.schema';
import { dishOptionItemSchema, dishOptionSchema } from '@flavorview/utils/schemas/dish-option.schema';
import { MENU_SCHEMA_MESSAGES } from '@flavorview/utils/schemas/menu-fields';
import { buildCategoryCandidate, toCategoryUpdateArgs } from './category-form';
import { buildDishCandidate, buildEmptyDishValues, readDishFormValues, toDishUpdateArgs } from './dish-form';
import { categoryErrors, dishErrors, MENU_ERROR_MESSAGES, optionErrors, toMenuActionError } from './menu-errors';
import { buildOptionCandidate, buildOptionItemCandidate, describeSelectionRule, EMPTY_OPTION_VALUES } from './option-form';

const CATEGORY_UUID = '8b7a6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d';
const FILES_URL = 'http://localhost:3000/files';

const formWith = (fields: Record<string, string>): FormData => {
  const formData = new FormData();
  Object.entries(fields).forEach(([name, value]) => formData.append(name, value));
  return formData;
};

describe('dish form → schema', () => {
  it('turns a posted form into valid dish data, with empty optional fields absent', () => {
    const values = readDishFormValues(formWith({ categoryUuid: CATEGORY_UUID, name: 'Tacos', price: '120.50', slug: ' ', isAvailable: 'true' }));

    const result = buildDishSchema(FILES_URL).safeParse(buildDishCandidate(values));

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ categoryUuid: CATEGORY_UUID, name: 'Tacos', price: 120.5, imageUrls: [], isAvailable: true });
  });

  it('reads an unchecked switch as not available', () => {
    expect(readDishFormValues(formWith({ name: 'x' })).isAvailable).toBe(false);
  });

  it('says "required" for an empty price instead of saving 0', () => {
    const result = buildDishSchema().safeParse(buildDishCandidate({ ...buildEmptyDishValues(CATEGORY_UUID), name: 'Tacos' }));

    expect(result.error?.issues.find(({ path }) => path[0] === 'price')?.message).toBe(MENU_SCHEMA_MESSAGES.PRICE_INVALID);
  });

  it('clears emptied optional fields on update with null', () => {
    const values = { ...buildEmptyDishValues(CATEGORY_UUID), originalModelGlbUrl: 'https://cdn.example.com/a.glb' };

    expect(toDishUpdateArgs({ categoryUuid: CATEGORY_UUID, name: 'Tacos', price: 1, imageUrls: [], isAvailable: true }, values)).toMatchObject({
      description: null,
      imageUrl: null,
      imageUrls: [],
      modelGlbUrl: null,
    });
  });
});

describe('category form → schema', () => {
  it('clears an emptied description on update', () => {
    const data = categorySchema.parse(buildCategoryCandidate({ name: 'Postres', description: '   ', icon: '' }));

    expect(toCategoryUpdateArgs(data)).toEqual({ name: 'Postres', description: null, icon: null });
  });
});

describe('option form → schema', () => {
  it('accepts the defaults of a new group (optional, pick one)', () => {
    const candidate = buildOptionCandidate({ ...EMPTY_OPTION_VALUES, name: 'Salsa' });

    expect(candidate.minSelections).toBe(0);
    expect(dishOptionSchema.safeParse(candidate).success).toBe(true);
  });

  it('keeps the minimum of a required group', () => {
    expect(buildOptionCandidate({ name: 'Término', isRequired: true, minSelections: '1', maxSelections: '1' }).minSelections).toBe(1);
  });

  it('reads an empty extra cost as free', () => {
    const candidate = buildOptionItemCandidate({ name: 'Extra queso', additionalPrice: '' });

    expect(candidate.additionalPrice).toBe(0);
    expect(dishOptionItemSchema.safeParse(candidate).success).toBe(true);
  });

  it.each([
    [{ isRequired: false, minSelections: 0, maxSelections: 1 }, 'Opcional · elige 1'],
    [{ isRequired: false, minSelections: 0, maxSelections: 3 }, 'Opcional · hasta 3'],
    [{ isRequired: true, minSelections: 2, maxSelections: 2 }, 'Obligatoria · elige 2'],
    [{ isRequired: true, minSelections: 1, maxSelections: 3 }, 'Obligatoria · de 1 a 3'],
  ])('describes %o as "%s"', (rules, label) => {
    expect(describeSelectionRule({ uuid: 'o', name: 'x', sortOrder: 0, items: [], ...rules })).toBe(label);
  });
});

describe('menu error mapping', () => {
  it('puts a taken dish slug under the slug field', () => {
    expect(dishErrors.toApiFailure(new ApiError('Slug already in use by another dish of this category', 'CONFLICT'))).toEqual({
      ok: false,
      fieldErrors: { slug: MENU_ERROR_MESSAGES.DISH_SLUG_TAKEN },
    });
  });

  it('puts a vanished category under the category field', () => {
    expect(dishErrors.toApiFailure(new ApiError('Category not found', 'NOT_FOUND')).fieldErrors).toEqual({ categoryUuid: MENU_ERROR_MESSAGES.CATEGORY_GONE });
  });

  it('maps every API selection rule to the minimum field', () => {
    const messages = [
      'minSelections cannot be greater than maxSelections',
      'A required option needs minSelections of at least 1',
      'An option with minSelections above 0 must be required',
    ];

    expect(messages.map((message) => Object.keys(optionErrors.toApiFailure(new ApiError(message, 'BAD_REQUEST')).fieldErrors))).toEqual([
      ['minSelections'],
      ['minSelections'],
      ['minSelections'],
    ]);
  });

  it('turns a not-found category into its alert', () => {
    expect(categoryErrors.toApiFailure(new ApiError('Category not found', 'NOT_FOUND')).message).toBe(MENU_ERROR_MESSAGES.CATEGORY_NOT_FOUND);
  });

  it('turns a move or remove failure into a safe ActionError', () => {
    const notFound = toMenuActionError(new ApiError('Dish 9 not found', 'NOT_FOUND'), dishErrors, MENU_ERROR_MESSAGES.DISH_SAVE_FAILED);
    const crash = toMenuActionError(new ApiError('relation "x" does not exist', 'INTERNAL_SERVER_ERROR'), dishErrors, MENU_ERROR_MESSAGES.DISH_SAVE_FAILED);
    const unknown = toMenuActionError(new TypeError('x'), dishErrors, MENU_ERROR_MESSAGES.DISH_SAVE_FAILED);

    expect(notFound).toMatchObject({ code: 'NOT_FOUND', message: MENU_ERROR_MESSAGES.DISH_NOT_FOUND });
    expect(crash).toMatchObject({ code: 'INTERNAL_SERVER_ERROR', message: MENU_ERROR_MESSAGES.DISH_SAVE_FAILED });
    expect(unknown.message).toBe(MENU_ERROR_MESSAGES.DISH_SAVE_FAILED);
  });

  it('passes an ActionError already raised (planListedMove) through untouched', () => {
    const original = new ActionError({ code: 'NOT_FOUND', message: MENU_ERROR_MESSAGES.DISH_NOT_FOUND });

    expect(toMenuActionError(original, dishErrors, MENU_ERROR_MESSAGES.DISH_SAVE_FAILED)).toBe(original);
  });
});
