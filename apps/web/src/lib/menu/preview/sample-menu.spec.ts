import { describe, expect, it } from 'vitest';
import type { PublicMenu } from '../menu-view';
import { SAMPLE_SECTIONS } from './sample-menu';
import { withSampleDishes } from './with-sample-dishes';

const buildMenu = (overrides: Partial<PublicMenu>): PublicMenu =>
  ({ name: 'La Brasa', brandColor: '#C2410C', categories: [], menuTemplate: 'CLASICA', featuredDishUuid: null, ...overrides }) as PublicMenu;

describe('withSampleDishes', () => {
  it('fills an empty menu with samples and keeps its name and brand color', () => {
    const { menu, isSample } = withSampleDishes(buildMenu({}));
    expect(isSample).toBe(true);
    expect(menu.name).toBe('La Brasa');
    expect(menu.brandColor).toBe('#C2410C');
    expect(menu.categories).toHaveLength(SAMPLE_SECTIONS.length);
  });

  it('treats categories with no dishes as empty', () => {
    const emptyCategory = { ...SAMPLE_SECTIONS[0], dishes: [] } as PublicMenu['categories'][number];
    expect(withSampleDishes(buildMenu({ categories: [emptyCategory] })).isSample).toBe(true);
  });

  it('returns a menu that has dishes untouched', () => {
    const original = buildMenu({ categories: [...SAMPLE_SECTIONS] });
    const result = withSampleDishes(original);
    expect(result.isSample).toBe(false);
    expect(result.menu).toBe(original);
  });

  it('features a sample dish only for Impacto', () => {
    expect(withSampleDishes(buildMenu({ menuTemplate: 'IMPACTO' })).menu.featuredDishUuid).not.toBeNull();
    expect(withSampleDishes(buildMenu({ menuTemplate: 'RETRO' })).menu.featuredDishUuid).toBeNull();
  });
});

describe('SAMPLE_SECTIONS', () => {
  it('has unique dish uuids, all with a photo', () => {
    const dishes = SAMPLE_SECTIONS.flatMap((section) => section.dishes);
    expect(new Set(dishes.map((dish) => dish.uuid)).size).toBe(dishes.length);
    dishes.forEach((dish) => expect(dish.imageUrl).toMatch(/^\/preview\//));
  });
});
