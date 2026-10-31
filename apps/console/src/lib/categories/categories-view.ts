import { validate as isUuid } from 'uuid';
import type { CategoriesQuery } from '../../../graphql/generated/graphql';
import { PAGE_PARAM, parsePageParam } from '../restaurants/restaurants-view';

export type CategoriesPage = CategoriesQuery['categories'];
export type CategoriesParams = { restaurantUuid?: string; page: number };

export const CATEGORIES_PATH = '/categories';
export const RESTAURANT_PARAM = 'restaurantUuid';
export const CATEGORY_TABLE_HEADERS = ['Categoría', 'Restaurante', 'Estado', 'Platos'];

export const CATEGORIES_MESSAGES = {
  LOAD_FAILED: 'No se pudieron cargar las categorías. Inténtalo de nuevo.',
  ALL_RESTAURANTS: 'Todos los restaurantes',
  ACTIVE: 'Activa',
  INACTIVE: 'Inactiva',
} as const;

export const parseCategoriesParams = (searchParams: URLSearchParams): CategoriesParams => {
  const restaurantUuid = searchParams.get(RESTAURANT_PARAM) ?? '';
  return {
    restaurantUuid: isUuid(restaurantUuid) ? restaurantUuid : undefined,
    page: parsePageParam(searchParams.get(PAGE_PARAM)),
  };
};

export const buildCategoriesHref = (params: CategoriesParams, page: number): string => {
  const query = new URLSearchParams();
  if (params.restaurantUuid) query.set(RESTAURANT_PARAM, params.restaurantUuid);
  if (page > 1) query.set(PAGE_PARAM, String(page));
  const queryString = query.toString();
  return queryString ? `${CATEGORIES_PATH}?${queryString}` : CATEGORIES_PATH;
};

export const buildCategoriesEmptyState = (params: CategoriesParams, isOutOfRange: boolean) => {
  if (isOutOfRange) {
    return { title: 'Esta página no existe', actionLabel: 'Volver a la página 1', href: buildCategoriesHref(params, 1) };
  }
  return params.restaurantUuid
    ? { title: 'Este restaurante no tiene categorías', actionLabel: 'Limpiar filtros', href: CATEGORIES_PATH }
    : { title: 'Todavía no hay categorías', actionLabel: 'Ver restaurantes', href: '/restaurants' };
};

export const toRestaurantSelectOptions = (restaurants: { uuid: string; name: string }[]) => [
  { value: '', label: CATEGORIES_MESSAGES.ALL_RESTAURANTS },
  ...restaurants.map(({ uuid, name }) => ({ value: uuid, label: name })),
];
