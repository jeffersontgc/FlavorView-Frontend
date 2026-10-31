import type { AstroCookies } from 'astro';
import { ApiError } from '@flavorview/utils/api-error';
import {
  MenuCategoriesDocument,
  MenuDishDocument,
  MenuDishesDocument,
  MenuRestaurantDocument,
  type MenuCategoriesQuery,
  type MenuDishesQuery,
  type MenuDishQuery,
  type MenuRestaurantQuery,
} from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import { buildPagination, collectAllPages } from '../collect-pages';

export type StudioRestaurant = MenuRestaurantQuery['myRestaurant'];
export type StudioCategory = MenuCategoriesQuery['myCategories']['items'][number];
export type StudioDish = MenuDishesQuery['myDishes']['items'][number];
export type DishDetail = MenuDishQuery['myDish'];
export type DishOptionDetail = NonNullable<DishDetail['options']>[number];
export type DishOptionItemDetail = NonNullable<DishOptionDetail['items']>[number];

export type StudioData = { restaurant: StudioRestaurant; categories: StudioCategory[]; dishes: StudioDish[] };

type ApiContext = { cookies: AstroCookies };

const LOAD_MESSAGES = {
  STUDIO_FAILED: 'No se pudo cargar tu menú. Inténtalo de nuevo.',
  DISH_FAILED: 'No se pudo cargar este plato. Inténtalo de nuevo.',
} as const;

// Only an unreachable API has a message safe and useful to show; anything else could leak internals
const toLoadErrorMessage = (error: unknown, fallback: string): string =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : fallback;

export const fetchAllCategories = (context: ApiContext): Promise<StudioCategory[]> =>
  collectAllPages(async (page) => {
    const { data } = await apiRequest(MenuCategoriesDocument, { pagination: buildPagination(page) }, context);
    return data.myCategories;
  });

// The whole menu in one listing (a few pages at most): counts per category come from it, no query per category
export const fetchAllDishes = (context: ApiContext, categoryUuid?: string): Promise<StudioDish[]> =>
  collectAllPages(async (page) => {
    const filter = categoryUuid ? { categoryUuid } : undefined;
    const { data } = await apiRequest(MenuDishesDocument, { filter, pagination: buildPagination(page) }, context);
    return data.myDishes;
  });

export const fetchDishDetail = async (context: ApiContext, uuid: string): Promise<DishDetail> => {
  const { data } = await apiRequest(MenuDishDocument, { uuid }, context);
  return data.myDish;
};

export type StudioLoadResult = { data: StudioData; errorMessage?: undefined } | { data?: undefined; errorMessage: string };

export const loadStudio = async (cookies: AstroCookies): Promise<StudioLoadResult> => {
  const context = { cookies };
  try {
    const [restaurantResponse, categories, dishes] = await Promise.all([
      apiRequest(MenuRestaurantDocument, {}, context),
      fetchAllCategories(context),
      fetchAllDishes(context),
    ]);
    return { data: { restaurant: restaurantResponse.data.myRestaurant, categories, dishes } };
  } catch (error) {
    return { errorMessage: toLoadErrorMessage(error, LOAD_MESSAGES.STUDIO_FAILED) };
  }
};

export type DishDetailResult =
  | { kind: 'none' }
  | { kind: 'found'; dish: DishDetail }
  | { kind: 'not-found' }
  | { kind: 'error'; errorMessage: string };

export const loadDishDetail = async (cookies: AstroCookies, uuid: string | undefined): Promise<DishDetailResult> => {
  if (!uuid) return { kind: 'none' };
  try {
    return { kind: 'found', dish: await fetchDishDetail({ cookies }, uuid) };
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return { kind: 'not-found' };
    return { kind: 'error', errorMessage: toLoadErrorMessage(error, LOAD_MESSAGES.DISH_FAILED) };
  }
};
