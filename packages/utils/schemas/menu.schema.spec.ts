import { describe, expect, it } from 'vitest';
import { categorySchema } from './category.schema';
import { buildDishSchema, dishSchema } from './dish.schema';
import { dishOptionItemSchema, dishOptionSchema } from './dish-option.schema';
import { MENU_LIMITS, MENU_SCHEMA_MESSAGES as MESSAGES } from './menu-fields';
import { isAllowedModelUrl, isFilesStorageUrl } from './model-url';

const CATEGORY_UUID = '8b7a6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d';
const FILES_URL = 'http://localhost:3000/files';

const VALID_DISH = {
  categoryUuid: CATEGORY_UUID,
  name: 'Pastel de zanahoria',
  price: 180.5,
  isAvailable: true,
};

// The first message reported for a field, as the form shows it
const fieldError = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, field: string) =>
  result.error?.issues.find(({ path }) => path.join('.') === field)?.message;

describe('dishSchema', () => {
  it('accepts a minimal valid dish and trims its name', () => {
    const result = dishSchema.safeParse({ ...VALID_DISH, name: '  Pastel  ' });

    expect(result.success).toBe(true);
    expect(result.data?.name).toBe('Pastel');
  });

  it.each([
    [{ name: '   ' }, 'name', MESSAGES.REQUIRED],
    [{ name: 'x'.repeat(MENU_LIMITS.NAME_MAX + 1) }, 'name', MESSAGES.NAME_TOO_LONG],
    [{ categoryUuid: 'not-a-uuid' }, 'categoryUuid', MESSAGES.CATEGORY_REQUIRED],
    [{ slug: 'Con Mayúsculas' }, 'slug', MESSAGES.SLUG_INVALID],
    [{ slug: '-pastel' }, 'slug', MESSAGES.SLUG_INVALID],
    [{ price: -1 }, 'price', MESSAGES.PRICE_NEGATIVE],
    [{ price: 10.123 }, 'price', MESSAGES.PRICE_DECIMALS],
    [{ price: Number.NaN }, 'price', MESSAGES.PRICE_INVALID],
    [{ price: MENU_LIMITS.MONEY_MAX + 1 }, 'price', MESSAGES.PRICE_TOO_HIGH],
    [{ imageUrl: 'http://cdn.example.com/a.jpg' }, 'imageUrl', MESSAGES.URL_INVALID],
    [{ modelGlbUrl: 'https://cdn.example.com/model.obj' }, 'modelGlbUrl', MESSAGES.GLB_INVALID],
    [{ modelUsdzUrl: 'https://cdn.example.com/model.glb' }, 'modelUsdzUrl', MESSAGES.USDZ_INVALID],
  ])('rejects %o on %s', (overrides, field, message) => {
    expect(fieldError(dishSchema.safeParse({ ...VALID_DISH, ...overrides }), field)).toBe(message);
  });

  it('accepts https models with a query string', () => {
    const result = dishSchema.safeParse({
      ...VALID_DISH,
      modelGlbUrl: 'https://cdn.example.com/m.glb?v=2',
      modelUsdzUrl: 'https://cdn.example.com/m.usdz#ar',
    });

    expect(result.success).toBe(true);
  });

  it('refuses http models without the storage config', () => {
    expect(fieldError(dishSchema.safeParse({ ...VALID_DISH, modelGlbUrl: `${FILES_URL}/scans/a/model.glb` }), 'modelGlbUrl')).toBe(MESSAGES.URL_INVALID);
  });

  it('accepts http models of our own storage, and only those', () => {
    const schema = buildDishSchema(FILES_URL);

    expect(schema.safeParse({ ...VALID_DISH, modelGlbUrl: `${FILES_URL}/scans/a/model.glb` }).success).toBe(true);
    expect(fieldError(schema.safeParse({ ...VALID_DISH, modelGlbUrl: 'http://evil.example.com/model.glb' }), 'modelGlbUrl')).toBe(MESSAGES.URL_INVALID);
  });
});

describe('model url rules', () => {
  it('only lets a path under the storage base through, not a look-alike prefix', () => {
    expect(isFilesStorageUrl(`${FILES_URL}/scans/a.glb`, FILES_URL)).toBe(true);
    expect(isFilesStorageUrl(`${FILES_URL}/scans/a.glb`, `${FILES_URL}/`)).toBe(true);
    expect(isFilesStorageUrl('http://localhost:3000/files-evil/a.glb', FILES_URL)).toBe(false);
    expect(isFilesStorageUrl(`${FILES_URL}/a.glb`, undefined)).toBe(false);
  });

  it('allows https anywhere and http only under the storage base', () => {
    expect(isAllowedModelUrl('https://cdn.example.com/a.glb', undefined)).toBe(true);
    expect(isAllowedModelUrl('http://cdn.example.com/a.glb', FILES_URL)).toBe(false);
    expect(isAllowedModelUrl('not a url', FILES_URL)).toBe(false);
  });
});

describe('categorySchema', () => {
  it('needs a name and keeps an optional description', () => {
    expect(categorySchema.safeParse({ name: 'Postres', description: ' Dulces ' }).data).toEqual({ name: 'Postres', description: 'Dulces' });
    expect(fieldError(categorySchema.safeParse({ name: '' }), 'name')).toBe(MESSAGES.REQUIRED);
  });
});

describe('dishOptionSchema', () => {
  it.each([
    [{ isRequired: true, minSelections: 1, maxSelections: 1 }],
    [{ isRequired: false, minSelections: 0, maxSelections: 3 }],
    [{ isRequired: true, minSelections: 2, maxSelections: 2 }],
  ])('accepts %o', (rules) => {
    expect(dishOptionSchema.safeParse({ name: 'Salsa', ...rules }).success).toBe(true);
  });

  it.each([
    [{ isRequired: false, minSelections: 0, maxSelections: 0 }, 'maxSelections', MESSAGES.MAX_BELOW_ONE],
    [{ isRequired: true, minSelections: 3, maxSelections: 2 }, 'minSelections', MESSAGES.MIN_ABOVE_MAX],
    [{ isRequired: true, minSelections: 0, maxSelections: 2 }, 'minSelections', MESSAGES.REQUIRED_WITHOUT_MIN],
    [{ isRequired: false, minSelections: 1, maxSelections: 2 }, 'minSelections', MESSAGES.MIN_WITHOUT_REQUIRED],
    [{ isRequired: false, minSelections: 0, maxSelections: 1.5 }, 'maxSelections', MESSAGES.SELECTIONS_INVALID],
    [{ isRequired: false, minSelections: -1, maxSelections: 1 }, 'minSelections', MESSAGES.SELECTIONS_NEGATIVE],
    [{ isRequired: false, minSelections: 0, maxSelections: MENU_LIMITS.SELECTIONS_MAX + 1 }, 'maxSelections', MESSAGES.SELECTIONS_TOO_HIGH],
  ])('rejects %o on %s', (rules, field, message) => {
    expect(fieldError(dishOptionSchema.safeParse({ name: 'Salsa', ...rules }), field)).toBe(message);
  });
});

describe('dishOptionItemSchema', () => {
  it('accepts a free item and refuses a negative or over-precise price', () => {
    expect(dishOptionItemSchema.safeParse({ name: 'Extra queso', additionalPrice: 0 }).success).toBe(true);
    expect(fieldError(dishOptionItemSchema.safeParse({ name: 'Extra', additionalPrice: -5 }), 'additionalPrice')).toBe(MESSAGES.PRICE_NEGATIVE);
    expect(fieldError(dishOptionItemSchema.safeParse({ name: 'Extra', additionalPrice: 1.005 }), 'additionalPrice')).toBe(MESSAGES.PRICE_DECIMALS);
  });
});
