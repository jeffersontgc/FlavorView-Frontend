import type { AstroCookies } from 'astro';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { loadRestaurant } from './load-restaurant';
import { RESTAURANTS_MESSAGES } from './restaurants-view';

type ApiCall = () => Promise<unknown>;

// A plain function behind the mock: vi.fn wraps every rejected call in an extra promise that vitest reports as unhandled
const apiState = vi.hoisted(() => ({ calls: 0, respond: (() => Promise.resolve({})) as ApiCall }));

vi.mock('../api', () => ({
  apiRequest: () => {
    apiState.calls += 1;
    return apiState.respond();
  },
}));

const UUID = '2530d1bb-9761-45be-a5ed-6a34397d4960';
const cookies = {} as AstroCookies;

const rejectWith = (error: ApiError): void => {
  apiState.respond = () => Promise.reject(error);
};

describe('loadRestaurant', () => {
  beforeEach(() => {
    apiState.calls = 0;
    apiState.respond = () => Promise.resolve({});
  });

  it('is not found for a malformed uuid without calling the API', async () => {
    expect(await loadRestaurant(cookies, 'not-a-uuid')).toEqual({ kind: 'not-found' });
    expect(apiState.calls).toBe(0);
  });

  it('is not found when the API says NOT_FOUND', async () => {
    rejectWith(new ApiError('Restaurant not found', 'NOT_FOUND', 200));
    expect(await loadRestaurant(cookies, UUID)).toEqual({ kind: 'not-found' });
  });

  it('shows the network message when the API is unreachable', async () => {
    rejectWith(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'));
    expect(await loadRestaurant(cookies, UUID)).toEqual({
      kind: 'error',
      errorMessage: 'No se pudo conectar con el servidor',
    });
  });

  it('hides any other error behind the generic message', async () => {
    rejectWith(new ApiError('relation "x" does not exist', 'INTERNAL_SERVER_ERROR'));
    expect(await loadRestaurant(cookies, UUID)).toEqual({
      kind: 'error',
      errorMessage: RESTAURANTS_MESSAGES.DETAIL_LOAD_FAILED,
    });
  });

  it('returns the restaurant and its summary', async () => {
    const responses = [{ data: { restaurant: { uuid: UUID } } }, { data: { restaurantSummary: { dishesCount: 3 } } }];
    apiState.respond = () => Promise.resolve(responses[apiState.calls - 1]);
    expect(await loadRestaurant(cookies, UUID)).toEqual({
      kind: 'found',
      restaurant: { uuid: UUID },
      summary: { dishesCount: 3 },
    });
  });
});
