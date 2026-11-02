import type { MenuDish, MenuSection, PublicMenu } from '../menu-view';

// Test data only (unit specs): a small menu shaped like the API answer

export const buildDish = (overrides: Partial<MenuDish> = {}): MenuDish => ({
  uuid: 'dish-uuid',
  name: 'Churrasco con chimichurri',
  slug: 'churrasco',
  description: 'Corte de res a la parrilla.',
  price: 480,
  imageUrl: null,
  imageUrls: [],
  modelGlbUrl: null,
  modelUsdzUrl: null,
  options: [],
  ...overrides,
});

export const buildSection = (overrides: Partial<MenuSection> = {}): MenuSection => ({
  uuid: 'category-uuid',
  name: 'Platos fuertes',
  slug: 'platos-fuertes',
  description: null,
  icon: null,
  dishes: [buildDish()],
  ...overrides,
});

export const buildMenu = (overrides: Partial<PublicMenu> = {}): PublicMenu => ({
  name: 'La Casona',
  slug: 'la-casona',
  logoUrl: null,
  coverImageUrl: null,
  address: null,
  city: 'Granada',
  country: 'Nicaragua',
  phone: null,
  brandColor: null,
  currency: 'NIO',
  supportedCurrencies: ['NIO', 'USD'],
  exchangeRate: 36.6,
  menuTemplate: 'CLASICA',
  featuredDishUuid: null,
  categories: [buildSection()],
  updatedAt: '2026-10-30T15:00:00.000Z',
  ...overrides,
});
