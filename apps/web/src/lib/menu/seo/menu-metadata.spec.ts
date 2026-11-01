import { describe, expect, it } from 'vitest';
import { buildDish, buildMenu, buildSection } from '../test-data/public-menu';
import {
  buildDishDescription,
  buildDishTitle,
  buildMenuDescription,
  buildMenuTitle,
  formatPriceRange,
  getMenuPriceRange,
  getRobotsDirective,
  isIndexableDeployment,
  joinNaturalList,
  truncateText,
} from './menu-metadata';
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, MIN_DESCRIPTION_LENGTH } from './seo-constants';

const length = (text: string): number => Array.from(text).length;

// La Casona as the e2e seeds it: three categories, a 3D dish, prices from C$ 110
const LA_CASONA = buildMenu({
  categories: [
    buildSection({
      name: 'Entradas',
      slug: 'entradas',
      dishes: [
        buildDish({ name: 'Vigorón', slug: 'vigoron', price: 150 }),
        buildDish({ name: 'Tostones con queso', slug: 'tostones', price: 110 }),
      ],
    }),
    buildSection({ name: 'Temporada', slug: 'temporada', dishes: [] }),
    buildSection({
      name: 'Platos fuertes',
      slug: 'platos-fuertes',
      dishes: [buildDish({ name: 'Churrasco', slug: 'churrasco', price: 480, modelGlbUrl: 'https://cdn.example.com/c.glb' })],
    }),
    buildSection({ name: 'Postres', slug: 'postres', dishes: [buildDish({ name: 'Tres leches', slug: 'tres-leches', price: 90 })] }),
  ],
});

describe('menu title', () => {
  it('names the restaurant, its city and what the page offers', () => {
    expect(buildMenuTitle(LA_CASONA)).toBe('Menú de La Casona en Granada · Precios y fotos');
  });

  it('falls back to the country, then to the name alone', () => {
    expect(buildMenuTitle({ name: 'La Casona', city: null, country: 'Nicaragua' })).toBe('Menú de La Casona en Nicaragua · Precios y fotos');
    expect(buildMenuTitle({ name: 'La Casona', city: null, country: null })).toBe('Menú de La Casona · Precios y fotos');
  });

  it('drops the suffix, then the place, then cuts the name to stay within 60 characters', () => {
    const longPlace = { name: 'Restaurante Los Cocoteros', city: 'San Juan del Sur', country: null };
    expect(buildMenuTitle(longPlace)).toBe('Menú de Restaurante Los Cocoteros en San Juan del Sur');

    const longName = { name: 'Restaurante y Parrillada Los Cocoteros del Gran Lago', city: 'Granada', country: null };
    expect(buildMenuTitle(longName)).toBe('Menú de Restaurante y Parrillada Los Cocoteros del Gran Lago');

    const veryLong = { name: 'Restaurante y Parrillada Familiar Los Cocoteros del Gran Lago Cocibolca', city: 'Granada', country: null };
    const title = buildMenuTitle(veryLong);
    expect(length(title)).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
    expect(title.endsWith('…')).toBe(true);
    expect(title.startsWith('Menú de Restaurante y Parrillada')).toBe(true);
  });

  it('collapses whitespace an owner typed into the name', () => {
    expect(buildMenuTitle({ name: '  La   Casona\n', city: 'Granada', country: null })).toBe('Menú de La Casona en Granada · Precios y fotos');
  });
});

describe('dish title', () => {
  it('is "<dish> · <restaurant>"', () => {
    expect(buildDishTitle('Pollo asado', 'La Casona')).toBe('Pollo asado · La Casona');
  });

  it('cuts the dish name first, keeping the restaurant', () => {
    const title = buildDishTitle('Sopa de queso con rosquillas somoteñas, cuajada y tortilla de maíz', 'La Casona');
    expect(length(title)).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
    expect(title.endsWith('… · La Casona')).toBe(true);
  });
});

describe('menu description', () => {
  it('lists categories, a few dishes, the lowest price and the 3D mention, within 140-160 characters', () => {
    const description = buildMenuDescription(LA_CASONA);

    expect(description.startsWith('Menú de La Casona en Granada: Entradas, Platos fuertes y Postres. Vigorón, Churrasco, Tres leches y más desde C$ 90.')).toBe(true);
    expect(description).toContain('Míralo en 3D.');
    expect(length(description)).toBeGreaterThanOrEqual(MIN_DESCRIPTION_LENGTH);
    expect(length(description)).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
  });

  it('only mentions 3D when a dish has a model, and is the same text every time', () => {
    const without3d = buildMenu({ categories: [buildSection({ dishes: [buildDish({ name: 'Baho', price: 300 })] })] });

    expect(buildMenuDescription(without3d)).not.toContain('3D');
    expect(buildMenuDescription(without3d)).toBe(buildMenuDescription(without3d));
  });

  it('pads a small menu with generic sentences up to the minimum length', () => {
    const small = buildMenu({ name: 'Ñandú', city: null, country: null, categories: [buildSection({ name: 'Café', dishes: [buildDish({ name: 'Capuchino', price: 60 })] })] });

    const description = buildMenuDescription(small);
    expect(description.startsWith('Menú de Ñandú: Café. Capuchino desde C$ 60.')).toBe(true);
    expect(length(description)).toBeGreaterThanOrEqual(MIN_DESCRIPTION_LENGTH);
    expect(length(description)).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
  });

  it('drops detail instead of exceeding 160 characters with long names', () => {
    const verbose = buildMenu({
      name: 'Restaurante y Parrillada Familiar Los Cocoteros',
      city: 'San Juan del Sur',
      categories: ['Entradas para compartir', 'Platos fuertes de la parrilla', 'Postres de la abuela'].map((name, index) =>
        buildSection({ name, slug: `c${index}`, dishes: [buildDish({ name: `Especialidad número ${index} de la casa`, slug: `d${index}`, price: 100 + index })] }),
      ),
    });

    expect(length(buildMenuDescription(verbose))).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
  });

  it('still describes a menu without dishes', () => {
    expect(buildMenuDescription(buildMenu({ categories: [] }))).toContain('Menú de La Casona en Granada.');
  });
});

describe('dish description', () => {
  it('is the dish text plus its price and restaurant', () => {
    const dish = buildDish({ description: 'Corte de res a la parrilla', price: 480 });

    const description = buildDishDescription(LA_CASONA, dish);
    expect(description.startsWith('Corte de res a la parrilla. C$ 480 en La Casona, Granada.')).toBe(true);
    expect(length(description)).toBeGreaterThanOrEqual(MIN_DESCRIPTION_LENGTH);
    expect(length(description)).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
  });

  it('cuts a long dish text but keeps the price, and mentions 3D for a model', () => {
    const dish = buildDish({ description: 'Lorem ipsum dolor sit amet '.repeat(10), price: 480, modelGlbUrl: 'https://cdn.example.com/c.glb' });

    const description = buildDishDescription(LA_CASONA, dish);
    expect(length(description)).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
    expect(description).toContain('… C$ 480 en La Casona, Granada. Míralo en 3D sobre tu mesa.');
  });

  it('closes the gap to 140 characters with a short sentence when a long one does not fit', () => {
    const dish = buildDish({
      description: 'Corte de res a la parrilla, chimichurri de la casa y gallo pinto.',
      price: 480,
      modelGlbUrl: 'https://cdn.example.com/c.glb',
    });

    const description = buildDishDescription(LA_CASONA, dish);
    expect(description).toBe(
      'Corte de res a la parrilla, chimichurri de la casa y gallo pinto. C$ 480 en La Casona, Granada. Míralo en 3D sobre tu mesa. Mira el resto del menú.',
    );
    expect(length(description)).toBeGreaterThanOrEqual(MIN_DESCRIPTION_LENGTH);
  });

  it('uses the dish name when it has no description', () => {
    expect(buildDishDescription(LA_CASONA, buildDish({ name: 'Baho', description: null, price: 300 })).startsWith('Baho. C$ 300 en La Casona')).toBe(true);
  });
});

describe('price range', () => {
  it('spans the visible dishes in the main currency', () => {
    expect(getMenuPriceRange(LA_CASONA)).toEqual({ min: 90, max: 480 });
    expect(formatPriceRange(LA_CASONA)).toBe('C$ 90 – C$ 480');
    expect(formatPriceRange(buildMenu({ currency: 'USD', categories: [buildSection({ dishes: [buildDish({ price: 12.5 })] })] }))).toBe('US$ 12.50');
  });

  it('is null without dishes', () => {
    expect(getMenuPriceRange(buildMenu({ categories: [] }))).toBeNull();
    expect(formatPriceRange(buildMenu({ categories: [] }))).toBeNull();
  });
});

describe('robots rules', () => {
  it('indexes production and non-Vercel hosts only', () => {
    expect(isIndexableDeployment(undefined)).toBe(true);
    expect(isIndexableDeployment('production')).toBe(true);
    expect(isIndexableDeployment('preview')).toBe(false);
    expect(isIndexableDeployment('development')).toBe(false);
  });

  it('indexes a served menu, never a status page or a preview deployment', () => {
    expect(getRobotsDirective({ hasMenu: true, isIndexable: true })).toBe('index, follow, max-image-preview:large');
    expect(getRobotsDirective({ hasMenu: false, isIndexable: true })).toBe('noindex');
    expect(getRobotsDirective({ hasMenu: true, isIndexable: false })).toBe('noindex, nofollow');
  });
});

describe('text helpers', () => {
  it('joins lists the Spanish way', () => {
    expect(joinNaturalList(['A'])).toBe('A');
    expect(joinNaturalList(['A', 'B'])).toBe('A y B');
    expect(joinNaturalList(['A', 'B', 'C'])).toBe('A, B y C');
  });

  it('cuts at a word boundary, counting accented letters and emoji as one character', () => {
    expect(truncateText('Café con leche y pan', 12)).toBe('Café con…');
    expect(length(truncateText('🍲'.repeat(20), 10))).toBe(10);
  });
});
