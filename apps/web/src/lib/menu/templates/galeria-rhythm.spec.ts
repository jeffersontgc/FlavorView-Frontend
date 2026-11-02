import { describe, expect, it } from 'vitest';
import type { MenuDish } from '../menu-view';
import { buildGaleriaSlots } from './galeria-rhythm';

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

describe('buildGaleriaSlots', () => {
  it('turns 5 dishes with a photo into large, large, pair, large', () => {
    const slots = buildGaleriaSlots(['a', 'b', 'c', 'd', 'e'].map((slug) => buildDish(slug, true)));
    expect(slots.map((slot) => slot.kind)).toEqual(['large', 'large', 'pair', 'large']);
  });

  it('puts dishes without a photo in one text list at the end', () => {
    const dishes = [...['a', 'b', 'c', 'd'].map((slug) => buildDish(slug, true)), buildDish('x', false), buildDish('y', false)];
    const slots = buildGaleriaSlots(dishes);
    expect(slots.map((slot) => slot.kind)).toEqual(['large', 'large', 'pair', 'textList']);
    const last = slots[3];
    expect(last?.kind === 'textList' && last.dishes).toHaveLength(2);
  });

  it('returns no slots for no dishes and only a text list when none has a photo', () => {
    expect(buildGaleriaSlots([])).toEqual([]);
    expect(buildGaleriaSlots([buildDish('x', false)]).map((slot) => slot.kind)).toEqual(['textList']);
  });
});
