import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import {
  buildAttentionItems,
  buildModelPillLabel,
  buildPublicMenuUrl,
  buildScanNoticeItems,
  buildStatTiles,
  formatExchangeRate,
  formatMenuUrlLabel,
  formatRelativeTime,
  HOME_MESSAGES,
  MENU_PATH,
  SCAN_NOTICE_MESSAGES,
  toHomeErrorMessage,
  type HomeRestaurant,
  type HomeScanNotice,
  type HomeStats,
} from './home-view';

const STATS: HomeStats = {
  dishesCount: 12,
  availableDishesCount: 10,
  unavailableDishesCount: 2,
  dishesWithModelCount: 1,
  dishesWithoutImageCount: 3,
  categoriesCount: 4,
  hiddenCategoriesCount: 1,
  recentDishes: [],
};

const RESTAURANT: HomeRestaurant = {
  uuid: 'r-uuid',
  name: 'La Terraza',
  slug: 'la-terraza',
  logoUrl: null,
  status: 'ACTIVE',
  config: {
    brandColor: null,
    isActive: true,
    exchangeRate: 36.62,
    currency: 'NIO',
    supportedCurrencies: ['NIO', 'USD'],
    arDishesActive: true,
  },
};

const notice = (overrides: Partial<HomeScanNotice>): HomeScanNotice => ({
  scanUuid: 's',
  status: 'PROCESSING',
  stage: 2,
  dishUuid: 'd',
  dishName: 'Plato',
  categoryUuid: 'c',
  createdAt: '2026-10-31T12:00:00.000Z',
  ...overrides,
});

describe('toHomeErrorMessage', () => {
  it('shows the network message and hides any other API detail', () => {
    expect(toHomeErrorMessage(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'))).toBe('No se pudo conectar con el servidor');
    expect(toHomeErrorMessage(new ApiError('relation "dishes" does not exist', 'INTERNAL_SERVER_ERROR'))).toBe(HOME_MESSAGES.LOAD_FAILED);
    expect(toHomeErrorMessage(new Error('boom'))).toBe(HOME_MESSAGES.LOAD_FAILED);
  });
});

describe('public menu url', () => {
  it('joins the web base and the encoded slug, without a double slash', () => {
    expect(buildPublicMenuUrl('https://flavorview.app/', 'la-terraza')).toBe('https://flavorview.app/menu/la-terraza');
    expect(buildPublicMenuUrl('https://flavorview.app//', 'café y más')).toBe('https://flavorview.app/menu/caf%C3%A9%20y%20m%C3%A1s');
  });

  it('labels the url without its protocol', () => {
    expect(formatMenuUrlLabel('https://flavorview.app/menu/x')).toBe('flavorview.app/menu/x');
    expect(formatMenuUrlLabel('http://localhost:4321/menu/x')).toBe('localhost:4321/menu/x');
  });
});

describe('stat tiles', () => {
  it('formats the exchange rate as one unit of the secondary currency', () => {
    expect(formatExchangeRate(RESTAURANT)).toBe('1 US$ = C$ 36.62');
    expect(formatExchangeRate({ ...RESTAURANT, config: { ...RESTAURANT.config, currency: 'USD', exchangeRate: 0.0273 } })).toBe('1 C$ = US$ 0.0273');
  });

  it('has no rate with a single currency', () => {
    const singleCurrency = { ...RESTAURANT, config: { ...RESTAURANT.config, supportedCurrencies: ['NIO' as const] } };

    expect(formatExchangeRate(singleCurrency)).toBeNull();
    expect(buildStatTiles(STATS, singleCurrency).at(-1)?.value).toBe('Sin definir');
  });

  it('builds the four tiles and turns "Agotados" red only when there are sold-out dishes', () => {
    const tiles = buildStatTiles(STATS, RESTAURANT);

    expect(tiles.map(({ label, value }) => [label, value])).toEqual([
      ['Platos visibles', '10'],
      ['Categorías', '4'],
      ['Agotados', '2'],
      ['Tipo de cambio', '1 US$ = C$ 36.62'],
    ]);
    expect(tiles[0]?.caption).toBe('de 12 platos');
    expect(tiles[1]?.caption).toBe('1 oculta');
    expect(tiles[2]?.tone).toBe('danger');
    expect(buildStatTiles({ ...STATS, unavailableDishesCount: 0 }, RESTAURANT)[2]?.tone).toBe('default');
  });

  it('labels the 3D pill in singular and plural', () => {
    expect(buildModelPillLabel(0)).toBe('Aún sin platos en 3D');
    expect(buildModelPillLabel(1)).toBe('1 plato en 3D');
    expect(buildModelPillLabel(5)).toBe('5 platos en 3D');
  });
});

describe('buildAttentionItems', () => {
  it('lists dishes without a photo and sold-out dishes, pointing at the menu', () => {
    const items = buildAttentionItems(STATS);

    expect(items.map(({ key, title, href }) => [key, title, href])).toEqual([
      ['without-image', '3 platos sin foto', MENU_PATH],
      ['unavailable', '2 platos agotados', MENU_PATH],
    ]);
  });

  it('is empty when everything is in order', () => {
    expect(buildAttentionItems({ ...STATS, dishesWithoutImageCount: 0, unavailableDishesCount: 0 })).toEqual([]);
  });

  it('uses the singular for one dish', () => {
    expect(buildAttentionItems({ ...STATS, dishesWithoutImageCount: 0, unavailableDishesCount: 1 })[0]?.title).toBe('1 plato agotado');
  });
});

describe('formatRelativeTime', () => {
  const NOW = new Date('2026-10-31T12:00:00.000Z');

  it.each([
    ['2026-10-31T11:59:30.000Z', 'justo ahora'],
    ['2026-10-31T11:55:00.000Z', 'hace 5 minutos'],
    ['2026-10-31T09:00:00.000Z', 'hace 3 horas'],
    ['2026-10-30T12:00:00.000Z', 'ayer'],
    ['2026-10-26T12:00:00.000Z', 'hace 5 días'],
  ])('formats %s as "%s"', (isoDate, label) => {
    expect(formatRelativeTime(isoDate, NOW)).toBe(label);
  });
});

describe('buildScanNoticeItems', () => {
  it('puts ready models first with their own label and links each to its scan page', () => {
    const items = buildScanNoticeItems(
      [
        notice({ scanUuid: 'a', dishUuid: 'dish-a', dishName: 'Tacos', status: 'PROCESSING', stage: 3 }),
        notice({ scanUuid: 'b', dishUuid: 'dish-b', dishName: 'Pastel', status: 'READY', stage: 5 }),
      ],
      (dishUuid) => `/menu/escanear/${dishUuid}`,
      (stage) => `stage ${stage}`,
    );

    expect(items).toEqual([
      { key: 'b', dishName: 'Pastel', hint: SCAN_NOTICE_MESSAGES.READY_HINT, isReady: true, actionLabel: 'Revisar', href: '/menu/escanear/dish-b' },
      { key: 'a', dishName: 'Tacos', hint: 'stage 3', isReady: false, actionLabel: 'Ver', href: '/menu/escanear/dish-a' },
    ]);
  });

  it('does not reorder the notices it was given', () => {
    const notices = [notice({ scanUuid: 'a' }), notice({ scanUuid: 'b', status: 'READY' })];

    buildScanNoticeItems(notices, (uuid) => uuid, String);

    expect(notices.map(({ scanUuid }) => scanUuid)).toEqual(['a', 'b']);
  });
});
