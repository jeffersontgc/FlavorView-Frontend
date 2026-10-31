import type { AstroCookies } from 'astro';
import { CategoriesDocument, RestaurantOptionsDocument } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import { PAGE_SIZE, toRestaurantsErrorMessage } from '../restaurants/restaurants-view';
import { CATEGORIES_MESSAGES, type CategoriesPage, type CategoriesParams } from './categories-view';

export type CategoriesResult =
  | { categories: CategoriesPage; errorMessage?: undefined }
  | { categories?: undefined; errorMessage: string };

export const loadCategories = async (cookies: AstroCookies, params: CategoriesParams): Promise<CategoriesResult> => {
  try {
    const { data } = await apiRequest(
      CategoriesDocument,
      { filter: { restaurantUuid: params.restaurantUuid }, pagination: { page: params.page, take: PAGE_SIZE } },
      { cookies },
    );
    return { categories: data.categories };
  } catch (error) {
    return { errorMessage: toRestaurantsErrorMessage(error, CATEGORIES_MESSAGES.LOAD_FAILED) };
  }
};

// The filter is a convenience: if this list fails the page still works unfiltered
export const loadRestaurantOptions = async (cookies: AstroCookies): Promise<{ uuid: string; name: string }[]> => {
  try {
    const { data } = await apiRequest(RestaurantOptionsDocument, {}, { cookies });
    return data.restaurants.items;
  } catch {
    return [];
  }
};
