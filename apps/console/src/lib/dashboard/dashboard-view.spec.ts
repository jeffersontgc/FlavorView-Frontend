import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import {
  buildRestaurantPath,
  buildStatCards,
  getRestaurantState,
  toDashboardErrorMessage,
  type DashboardStats,
} from './dashboard-view';

const STATS: DashboardStats = { activeRestaurants: 4, inactiveRestaurants: 2, totalDishes: 31, latestRestaurants: [] };

describe('buildStatCards', () => {
  it('maps the stats to the three cards in display order', () => {
    expect(buildStatCards(STATS).map(({ label, value }) => [label, value])).toEqual([
      ['Restaurantes activos', 4],
      ['Restaurantes inactivos', 2],
      ['Platos', 31],
    ]);
  });

  it('keeps zeros on an empty database', () => {
    const zeroed = { ...STATS, activeRestaurants: 0, inactiveRestaurants: 0, totalDishes: 0 };

    expect(buildStatCards(zeroed).map(({ value }) => value)).toEqual([0, 0, 0]);
  });
});

describe('getRestaurantState', () => {
  it.each([
    [true, 'ACTIVE', 'Activo'],
    [false, 'ACTIVE', 'Inactivo'],
    [true, 'INACTIVE', 'Inactivo'],
    [false, 'INACTIVE', 'Inactivo'],
  ] as const)('isActive %s with status %s is %s', (isActive, status, label) => {
    expect(getRestaurantState({ isActive, status }).label).toBe(label);
  });
});

describe('buildRestaurantPath', () => {
  it('links to the restaurant detail', () => {
    expect(buildRestaurantPath('abc-123')).toBe('/restaurants/abc-123');
  });
});

describe('toDashboardErrorMessage', () => {
  it('keeps the network message', () => {
    expect(toDashboardErrorMessage(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'))).toBe(
      'No se pudo conectar con el servidor',
    );
  });

  it('hides unexpected API messages', () => {
    expect(toDashboardErrorMessage(new ApiError('relation "x" does not exist', 'INTERNAL_SERVER_ERROR'))).toBe(
      'No se pudieron cargar las estadísticas. Inténtalo de nuevo.',
    );
  });
});
