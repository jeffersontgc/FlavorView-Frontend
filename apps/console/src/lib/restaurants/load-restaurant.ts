import type { AstroCookies } from 'astro';
import { validate as isUuid } from 'uuid';
import { ApiError } from '@flavorview/utils/api-error';
import { RestaurantDocument, RestaurantSummaryDocument } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import {
  RESTAURANTS_MESSAGES,
  toRestaurantsErrorMessage,
  type RestaurantDetail,
  type RestaurantSummary,
} from './restaurants-view';

export type RestaurantResult =
  | { kind: 'found'; restaurant: RestaurantDetail; summary: RestaurantSummary }
  | { kind: 'not-found' }
  | { kind: 'error'; errorMessage: string };

const isNotFound = (error: unknown): boolean => error instanceof ApiError && error.code === 'NOT_FOUND';

// An unknown uuid and a malformed path segment are the same thing for the visitor: no such restaurant
export const loadRestaurant = async (cookies: AstroCookies, uuid: string): Promise<RestaurantResult> => {
  if (!isUuid(uuid)) return { kind: 'not-found' };
  try {
    const [{ data: detail }, { data: summary }] = await Promise.all([
      apiRequest(RestaurantDocument, { uuid }, { cookies }),
      apiRequest(RestaurantSummaryDocument, { uuid }, { cookies }),
    ]);
    return { kind: 'found', restaurant: detail.restaurant, summary: summary.restaurantSummary };
  } catch (error) {
    if (isNotFound(error)) return { kind: 'not-found' };
    return { kind: 'error', errorMessage: toRestaurantsErrorMessage(error, RESTAURANTS_MESSAGES.DETAIL_LOAD_FAILED) };
  }
};
