import { describe, expect, it } from 'vitest';
import { buildDish, buildMenu, buildSection } from '../test-data/public-menu';
import { buildMenuStructuredData, serializeStructuredData, toCountryCode } from './structured-data';

const SITE = 'https://flavorview-menu.vercel.app';
const SHARE_IMAGE = `${SITE}/og/menu/la-casona.jpg?v=1-x`;

const MENU = buildMenu({
  address: 'Calle La Calzada, 2c al lago',
  phone: '+505 8888 0000',
  coverImageUrl: 'https://cdn.example.com/cover.jpg',
  logoUrl: 'https://cdn.example.com/logo.png',
  categories: [
    buildSection({
      name: 'Platos fuertes',
      slug: 'platos-fuertes',
      description: 'De la parrilla',
      dishes: [
        buildDish({
          name: 'Churrasco',
          slug: 'churrasco',
          price: 480,
          imageUrl: 'https://cdn.example.com/churrasco.jpg',
          imageUrls: ['https://cdn.example.com/churrasco.jpg', 'https://cdn.example.com/churrasco-corte.jpg'],
          modelGlbUrl: 'https://cdn.example.com/churrasco.glb',
          modelUsdzUrl: 'https://cdn.example.com/churrasco.usdz',
        }),
        buildDish({ name: 'Quesillo', slug: 'quesillo', price: 120.5, description: null, isAvailable: false }),
      ],
    }),
    buildSection({ name: 'Vacía', slug: 'vacia', dishes: [] }),
  ],
});

type Node = Record<string, unknown>;
const getGraph = (data: Node): Node[] => data['@graph'] as Node[];
const getRestaurant = (data: Node): Node => getGraph(data)[0] as Node;
const getBreadcrumbs = (data: Node): Node => getGraph(data)[1] as Node;

describe('menu structured data', () => {
  const data = buildMenuStructuredData({ menu: MENU, siteUrl: SITE, openDish: null, shareImageUrl: SHARE_IMAGE });
  const restaurant = getRestaurant(data);
  const menu = restaurant.hasMenu as Node;
  const [section] = menu.hasMenuSection as Node[];
  const [churrasco, quesillo] = (section as Node).hasMenuItem as Node[];

  it('describes the Restaurant with its address, phone, price range and images', () => {
    expect(data['@context']).toBe('https://schema.org');
    expect(restaurant).toMatchObject({
      '@type': 'Restaurant',
      '@id': `${SITE}/menu/la-casona#restaurant`,
      name: 'La Casona',
      url: `${SITE}/menu/la-casona`,
      image: ['https://cdn.example.com/cover.jpg', 'https://cdn.example.com/logo.png'],
      logo: 'https://cdn.example.com/logo.png',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Calle La Calzada, 2c al lago',
        addressLocality: 'Granada',
        addressCountry: 'NI',
      },
      telephone: '+505 8888 0000',
      priceRange: 'C$ 120.50 – C$ 480',
      currenciesAccepted: 'NIO, USD',
    });
  });

  it('nests Menu → MenuSection → MenuItem → Offer, skipping empty categories', () => {
    expect(menu).toMatchObject({ '@type': 'Menu', name: 'Menú de La Casona', inLanguage: 'es', url: `${SITE}/menu/la-casona` });
    expect(menu.hasMenuSection).toHaveLength(1);
    expect(section).toMatchObject({
      '@type': 'MenuSection',
      name: 'Platos fuertes',
      description: 'De la parrilla',
      url: `${SITE}/menu/la-casona#cat-platos-fuertes`,
    });
    expect(churrasco).toMatchObject({
      '@type': 'MenuItem',
      name: 'Churrasco',
      url: `${SITE}/menu/la-casona?plato=churrasco`,
      // Every photo, the main one first
      image: ['https://cdn.example.com/churrasco.jpg', 'https://cdn.example.com/churrasco-corte.jpg'],
      offers: { '@type': 'Offer', price: 480, priceCurrency: 'NIO', availability: 'https://schema.org/InStock' },
    });
    expect(quesillo).toMatchObject({ offers: { price: 120.5, availability: 'https://schema.org/OutOfStock' } });
  });

  it('leaves out what a dish does not have instead of sending nulls', () => {
    expect(quesillo).not.toHaveProperty('description');
    expect(quesillo).not.toHaveProperty('image');
    expect(quesillo).not.toHaveProperty('subjectOf');
    expect(JSON.stringify(data)).not.toContain('null');
  });

  it('links the 3D model of a dish with its formats', () => {
    expect(churrasco?.subjectOf).toEqual({
      '@type': '3DModel',
      name: 'Modelo 3D de Churrasco',
      encoding: [
        { '@type': 'MediaObject', contentUrl: 'https://cdn.example.com/churrasco.glb', encodingFormat: 'model/gltf-binary' },
        { '@type': 'MediaObject', contentUrl: 'https://cdn.example.com/churrasco.usdz', encodingFormat: 'model/vnd.usdz+zip' },
      ],
    });
  });

  it('has a breadcrumb "La Casona › Menú"', () => {
    expect(getBreadcrumbs(data)).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'La Casona', item: `${SITE}/menu/la-casona` },
        { '@type': 'ListItem', position: 2, name: 'Menú' },
      ],
    });
  });

  it('goes down to the dish on a dish page', () => {
    const dishData = buildMenuStructuredData({ menu: MENU, siteUrl: SITE, openDish: { name: 'Churrasco', slug: 'churrasco' }, shareImageUrl: SHARE_IMAGE });

    expect((getBreadcrumbs(dishData).itemListElement as Node[]).map((item) => [item.name, item.item])).toEqual([
      ['La Casona', `${SITE}/menu/la-casona`],
      ['Platos fuertes', `${SITE}/menu/la-casona#cat-platos-fuertes`],
      ['Churrasco', `${SITE}/menu/la-casona?plato=churrasco`],
    ]);
  });

  it('uses the share card as the image of a restaurant without photos, and no address without one', () => {
    const bare = buildMenuStructuredData({
      menu: buildMenu({ city: null, country: null }),
      siteUrl: SITE,
      openDish: null,
      shareImageUrl: SHARE_IMAGE,
    });

    expect(getRestaurant(bare).image).toEqual([SHARE_IMAGE]);
    expect(getRestaurant(bare)).not.toHaveProperty('address');
  });
});

describe('country code', () => {
  it('turns any spelling of Nicaragua into NI and keeps other countries', () => {
    expect(toCountryCode('Nicaragua')).toBe('NI');
    expect(toCountryCode(' NICARAGUA ')).toBe('NI');
    expect(toCountryCode('Nicarágua')).toBe('NI');
    expect(toCountryCode('Costa Rica')).toBe('Costa Rica');
    expect(toCountryCode(null)).toBeNull();
  });
});

describe('structured data serialization', () => {
  it('keeps a dish named "</script>" inside the script element and parses back unchanged', () => {
    const hostile = buildMenu({
      name: 'Casa </script><script>alert(1)</script>',
      categories: [buildSection({ dishes: [buildDish({ name: '</script><img src=x onerror=alert(1)>', description: 'a & b <c>' })] })],
    });
    const data = buildMenuStructuredData({ menu: hostile, siteUrl: SITE, openDish: null, shareImageUrl: SHARE_IMAGE });

    const serialized = serializeStructuredData(data);

    expect(serialized).not.toMatch(/<\/script/i);
    expect(serialized).not.toMatch(/[<>&]/);
    expect(JSON.parse(serialized)).toEqual(data);
  });
});
