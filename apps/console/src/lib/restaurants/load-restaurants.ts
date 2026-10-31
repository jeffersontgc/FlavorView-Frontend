import type { AstroCookies } from 'astro';
import { RestaurantsDocument } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import {
  PAGE_SIZE,
  RESTAURANTS_MESSAGES,
  toFilterVariables,
  toRestaurantsErrorMessage,
  type ListParams,
  type RestaurantsPage,
} from './restaurants-view';

export type RestaurantsResult =
  | { restaurants: RestaurantsPage; errorMessage?: undefined }
  | { restaurants?: undefined; errorMessage: string };

export const loadRestaurants = async (cookies: AstroCookies, params: ListParams): Promise<RestaurantsResult> => {
  try {
    const { data } = await apiRequest(
      RestaurantsDocument,
      { filter: toFilterVariables(params), pagination: { page: params.page, take: PAGE_SIZE } },
      { cookies },
    );
    return { restaurants: data.restaurants };
  } catch (error) {
    return { errorMessage: toRestaurantsErrorMessage(error, RESTAURANTS_MESSAGES.LOAD_FAILED) };
  }
};
