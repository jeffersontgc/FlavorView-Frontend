import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import {
  buildListHref,
  buildMenuUrl,
  buildRestaurantFacts,
  buildSummaryCards,
  getEmptyState,
  RESTAURANTS_MESSAGES,
  toRestaurantsErrorMessage,
  MAX_PAGE,
  parseListParams,
  SEARCH_MAX_LENGTH,
  toFilterVariables,
  type RestaurantDetail,
} from './restaurants-view';

const parse = (query: string) => parseListParams(new URLSearchParams(query));

const RESTAURANT: RestaurantDetail = {
  uuid: 'u',
  name: 'La Casa',
  slug: 'la-casa',
  logoUrl: null,
  coverImageUrl: null,
  address: null,
  city: 'Managua',
  country: null,
  phone: null,
  config: {
    currency: 'NIO',
    supportedCurrencies: ['NIO', 'USD'],
    exchangeRate: 36.5,
    arDishesActive: false,
    arDishesLimit: 0,
    isActive: true,
  },
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00Z',
  owner: null,
};

describe('parseListParams', () => {
  it('defaults to an empty first page', () => {
    expect(parse('')).toEqual({ search: '', state: undefined, page: 1 });
  });

  it.each(['0', '-3', 'abc', '', 'NaN'])('clamps page "%s" to 1', (page) => {
    expect(parse(`page=${page}`).page).toBe(1);
  });

  it('keeps a valid page and caps absurd ones', () => {
    expect(parse('page=3').page).toBe(3);
    expect(parse('page=99999999999999').page).toBe(MAX_PAGE);
  });

  it('ignores an unknown state and keeps valid ones', () => {
    expect(parse('state=banana').state).toBeUndefined();
    expect(parse('state=ACTIVE').state).toBeUndefined();
    expect(parse('state=inactive').state).toBe('inactive');
  });

  it('trims and limits the search', () => {
    expect(parse('search=%20%20taco%20').search).toBe('taco');
    expect(parse(`search=${'a'.repeat(300)}`).search).toHaveLength(SEARCH_MAX_LENGTH);
  });
});

describe('toFilterVariables', () => {
  it('maps the URL state to the API enum and drops empties', () => {
    expect(toFilterVariables({ search: '', state: 'active', page: 1 })).toEqual({ search: undefined, state: 'ACTIVE' });
    expect(toFilterVariables({ search: '50%', page: 1 })).toEqual({ search: '50%', state: undefined });
  });
});

describe('buildListHref', () => {
  it('keeps the filters and omits page 1', () => {
    const params = { search: '50% off', state: 'active' as const, page: 4 };
    expect(buildListHref(params, 1)).toBe('/restaurants?search=50%25+off&state=active');
    expect(buildListHref(params, 2)).toBe('/restaurants?search=50%25+off&state=active&page=2');
  });

  it('is the bare path without filters', () => {
    expect(buildListHref({ search: '', page: 1 }, 1)).toBe('/restaurants');
  });
});

describe('buildMenuUrl', () => {
  it('joins the base url and the encoded slug without double slashes', () => {
    expect(buildMenuUrl('https://flavorview.app/', 'la casa')).toBe('https://flavorview.app/menu/la%20casa');
  });
});

describe('buildRestaurantFacts', () => {
  it('falls back for missing contact data and shows the rate', () => {
    const facts = Object.fromEntries(buildRestaurantFacts(RESTAURANT, 'x', 0).map(({ label, value }) => [label, value]));
    expect(facts['Teléfono']).toBe('No registrado');
    expect(facts['Ubicación']).toBe('Managua');
    expect(facts['Tasa de cambio']).toBe('1 USD = C$36.50');
  });

  const rateOf = (restaurant: RestaurantDetail) =>
    buildRestaurantFacts(restaurant, 'x', 0).find(({ label }) => label === 'Tasa de cambio')?.value;

  it('words the rate from the secondary currency when USD is the main one', () => {
    const usdMain = {
      ...RESTAURANT,
      config: { ...RESTAURANT.config, currency: 'USD' as const, supportedCurrencies: ['USD' as const, 'NIO' as const], exchangeRate: 0.5 },
    };
    expect(rateOf(usdMain)).toBe('1 NIO = USD 0.50');
  });

  it('has no rate with a single supported currency', () => {
    expect(rateOf({ ...RESTAURANT, config: { ...RESTAURANT.config, supportedCurrencies: ['NIO' as const] } })).toBe(RESTAURANTS_MESSAGES.NOT_PROVIDED);
  });
});

describe('buildSummaryCards', () => {
  it('maps the four counts', () => {
    const summary = { categoriesCount: 1, activeCategoriesCount: 2, dishesCount: 3, availableDishesCount: 4, arDishesUsedCount: 0 };
    expect(buildSummaryCards(summary).map(({ value }) => value)).toEqual([1, 2, 3, 4]);
  });
});

describe('getEmptyState', () => {
  const base = { search: '', page: 1 };

  it('links back to page 1 keeping the filters when the page is out of range', () => {
    expect(getEmptyState({ search: 'taco', page: 9 }, true)).toEqual({
      title: 'Esta página no existe',
      actionLabel: 'Volver a la página 1',
      href: '/restaurants?search=taco',
    });
  });

  it('offers to clear the filters when nothing matches', () => {
    expect(getEmptyState({ ...base, state: 'active' }, false)).toMatchObject({ actionLabel: 'Limpiar filtros', href: '/restaurants' });
  });

  it('offers to create the first restaurant without filters', () => {
    expect(getEmptyState(base, false)).toMatchObject({ actionLabel: 'Crear restaurante', href: '/restaurants/new' });
  });
});

describe('toRestaurantsErrorMessage', () => {
  it('keeps the network message', () => {
    expect(toRestaurantsErrorMessage(new ApiError('Sin conexión', 'NETWORK_ERROR'), 'fallback')).toBe('Sin conexión');
  });

  it.each([new ApiError('boom', 'INTERNAL_SERVER_ERROR'), new Error('boom'), 'boom'])('hides %s', (error) => {
    expect(toRestaurantsErrorMessage(error, 'fallback')).toBe('fallback');
  });
});
