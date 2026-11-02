import { describe, expect, it } from 'vitest';
import type { MenuDish, MenuSection } from '../menu-view';
import { buildFeedStories } from './feed-stories';

const buildDish = (slug: string, imageUrl: string | null): MenuDish => ({
  uuid: slug,
  name: slug,
  slug,
  description: null,
  price: 100,
  imageUrl,
  imageUrls: imageUrl ? [imageUrl] : [],
  modelGlbUrl: null,
  modelUsdzUrl: null,
  options: [],
});

const buildSection = (name: string, dishes: MenuDish[]): MenuSection => ({
  uuid: name,
  name,
  slug: name.toLowerCase(),
  description: null,
  icon: null,
  dishes,
});

describe('buildFeedStories', () => {
  it('gives a section without photos a null photo and its first letter', () => {
    const [story] = buildFeedStories([buildSection('postres', [buildDish('flan', null)])]);
    expect(story).toEqual({ sectionSlug: 'postres', label: 'postres', photoUrl: null, initial: 'P' });
  });

  it('uses the photo of the first dish that has one', () => {
    const [story] = buildFeedStories([buildSection('Pizzas', [buildDish('a', null), buildDish('b', '/b.webp'), buildDish('c', '/c.webp')])]);
    expect(story?.photoUrl).toBe('/b.webp');
  });
});
