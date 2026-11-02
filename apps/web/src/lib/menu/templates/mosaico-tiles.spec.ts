import { describe, expect, it } from 'vitest';
import type { MenuDish } from '../menu-view';
import { buildMosaicoTiles } from './mosaico-tiles';

const buildDish = (slug: string, hasPhoto: boolean): MenuDish => ({
  uuid: slug,
  name: slug,
  slug,
  description: null,
  price: 100,
  imageUrl: hasPhoto ? `/${slug}.webp` : null,
  imageUrls: hasPhoto ? [`/${slug}.webp`] : [],
  modelGlbUrl: null,
  modelUsdzUrl: null,
  options: [],
});

describe('buildMosaicoTiles', () => {
  it('uses the second dish as wide when the first has no photo', () => {
    const result = buildMosaicoTiles([buildDish('a', false), buildDish('b', true), buildDish('c', true)]);
    expect(result.wide?.slug).toBe('b');
    expect(result.tiles.map((dish) => dish.slug)).toEqual(['c']);
    expect(result.textList.map((dish) => dish.slug)).toEqual(['a']);
  });

  it('has no wide piece when no dish has a photo', () => {
    const result = buildMosaicoTiles([buildDish('a', false)]);
    expect(result.wide).toBeNull();
    expect(result.tiles).toEqual([]);
  });
});
