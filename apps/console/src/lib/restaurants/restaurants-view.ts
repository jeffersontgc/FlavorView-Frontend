import { ApiError } from '@flavorview/utils/api-error';
import { formatMoney } from '@flavorview/utils/helpers';
import type {
  Currency,
  RestaurantQuery,
  RestaurantState,
  RestaurantSummaryQuery,
  RestaurantsQuery,
} from '../../../graphql/generated/graphql';

export type RestaurantsPage = RestaurantsQuery['restaurants'];
export type RestaurantDetail = RestaurantQuery['restaurant'];
export type RestaurantSummary = RestaurantSummaryQuery['restaurantSummary'];

export type StateParam = 'active' | 'inactive';
export type ListParams = { search: string; state?: StateParam; page: number };
export type Fact = { label: string; value: string };
export type SummaryCard = { label: string; value: number };

export const RESTAURANTS_PATH = '/restaurants';
export const NEW_RESTAURANT_PATH = `${RESTAURANTS_PATH}/new`;
export const RESTAURANT_TABLE_HEADERS = ['Restaurante', 'Owner', 'Creado', 'Estado'];
export const NOT_FOUND_STATUS = 404;
// Redirect after a form POST: the browser follows it with a GET
export const SEE_OTHER_STATUS = 303;
export const PAGE_SIZE = 20;
export const SEARCH_MAX_LENGTH = 100;
export const MAX_PAGE = 1_000_000;
export const SEARCH_PARAM = 'search';
export const STATE_PARAM = 'state';
export const PAGE_PARAM = 'page';

const STATE_PARAM_TO_FILTER: Record<StateParam, RestaurantState> = { active: 'ACTIVE', inactive: 'INACTIVE' };

export const STATE_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
];

export const RESTAURANTS_MESSAGES = {
  LOAD_FAILED: 'No se pudieron cargar los restaurantes. Inténtalo de nuevo.',
  DETAIL_LOAD_FAILED: 'No se pudo cargar el restaurante. Inténtalo de nuevo.',
  NOT_FOUND: 'Restaurante no encontrado',
  NOT_PROVIDED: 'No registrado',
  OWNER_ACTIVE: 'Activo',
  OWNER_REMOVED: 'Dado de baja',
} as const;

const MENU_PATH_PREFIX = '/menu';
const TRAILING_SLASHES = /\/+$/;

const isStateParam = (value: string | null): value is StateParam => value === 'active' || value === 'inactive';

export const parsePageParam = (value: string | null): number => {
  const page = Number.parseInt(value ?? '', 10);
  return Number.isInteger(page) ? Math.min(Math.max(page, 1), MAX_PAGE) : 1;
};

// Garbage in the URL never throws: page falls back to 1 and an unknown state is dropped
export const parseListParams = (searchParams: URLSearchParams): ListParams => {
  const search = (searchParams.get(SEARCH_PARAM) ?? '').trim().slice(0, SEARCH_MAX_LENGTH);
  const state = searchParams.get(STATE_PARAM);
  return {
    search,
    state: isStateParam(state) ? state : undefined,
    page: parsePageParam(searchParams.get(PAGE_PARAM)),
  };
};

export const toFilterVariables = ({ search, state }: ListParams): { search?: string; state?: RestaurantState } => ({
  search: search || undefined,
  state: state ? STATE_PARAM_TO_FILTER[state] : undefined,
});

export const hasActiveFilters = ({ search, state }: ListParams): boolean => Boolean(search || state);

export const buildListHref = (params: ListParams, page: number): string => {
  const query = new URLSearchParams();
  if (params.search) query.set(SEARCH_PARAM, params.search);
  if (params.state) query.set(STATE_PARAM, params.state);
  if (page > 1) query.set(PAGE_PARAM, String(page));
  const queryString = query.toString();
  return queryString ? `${RESTAURANTS_PATH}?${queryString}` : RESTAURANTS_PATH;
};

export type EmptyState = { title: string; actionLabel: string; href: string };

export const getEmptyState = (params: ListParams, isOutOfRange: boolean): EmptyState => {
  if (isOutOfRange) {
    return { title: 'Esta página no existe', actionLabel: 'Volver a la página 1', href: buildListHref(params, 1) };
  }
  if (hasActiveFilters(params)) {
    return { title: 'Ningún restaurante coincide con los filtros', actionLabel: 'Limpiar filtros', href: RESTAURANTS_PATH };
  }
  return { title: 'Todavía no hay restaurantes', actionLabel: 'Crear restaurante', href: NEW_RESTAURANT_PATH };
};

export const buildMenuUrl = (webBaseUrl: string, slug: string): string =>
  `${webBaseUrl.replace(TRAILING_SLASHES, '')}${MENU_PATH_PREFIX}/${encodeURIComponent(slug)}`;

const formatExchangeRate = ({ currency, supportedCurrencies, exchangeRate }: RestaurantDetail['config']): string => {
  const secondary: Currency | undefined = supportedCurrencies.find((supported) => supported !== currency);
  return secondary
    ? `1 ${secondary} = ${formatMoney(exchangeRate, currency)}`
    : RESTAURANTS_MESSAGES.NOT_PROVIDED;
};

// "Activo · 12 de 20 usados" or "Inactivo"
const buildArDishesLabel = (
  { arDishesActive, arDishesLimit }: Pick<RestaurantDetail['config'], 'arDishesActive' | 'arDishesLimit'>,
  usedCount: number,
): string => (arDishesActive ? `Activo · ${usedCount} de ${arDishesLimit} usados` : 'Inactivo');

const joinPresent = (parts: (string | null)[]): string => parts.filter(Boolean).join(', ');

export const buildRestaurantFacts = (
  restaurant: RestaurantDetail,
  menuUrl: string,
  arDishesUsedCount: number,
): Fact[] => [
  { label: 'Nombre', value: restaurant.name },
  { label: 'Slug', value: restaurant.slug },
  { label: 'Menú', value: menuUrl },
  { label: 'Teléfono', value: restaurant.phone ?? RESTAURANTS_MESSAGES.NOT_PROVIDED },
  {
    label: 'Ubicación',
    value: joinPresent([restaurant.address, restaurant.city, restaurant.country]) || RESTAURANTS_MESSAGES.NOT_PROVIDED,
  },
  { label: 'Moneda principal', value: restaurant.config.currency },
  { label: 'Monedas aceptadas', value: restaurant.config.supportedCurrencies.join(', ') },
  { label: 'Tasa de cambio', value: formatExchangeRate(restaurant.config) },
  { label: 'Platos en 3D', value: buildArDishesLabel(restaurant.config, arDishesUsedCount) },
];

export const buildSummaryCards = (summary: RestaurantSummary): SummaryCard[] => [
  { label: 'Categorías', value: summary.categoriesCount },
  { label: 'Categorías activas', value: summary.activeCategoriesCount },
  { label: 'Platos', value: summary.dishesCount },
  { label: 'Platos disponibles', value: summary.availableDishesCount },
];

export const buildRestaurantEditPath = (uuid: string): string => `${RESTAURANTS_PATH}/${uuid}/edit`;

// Only an unreachable API has a message safe to show; anything else could leak internals
export const toRestaurantsErrorMessage = (error: unknown, fallback: string): string =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : fallback;

export const DEACTIVATE_MESSAGE = 'El menú dejará de mostrarse y el owner no podrá entrar a su panel hasta que lo reactives';

export const buildRemoveMessage = ({ name, owner }: RestaurantDetail): string =>
  owner
    ? `Se eliminará ${name} y la cuenta de su owner ${owner.email}. El menú dejará de funcionar y esta acción no se puede deshacer desde la consola`
    : `Se eliminará ${name}. El menú dejará de funcionar y esta acción no se puede deshacer desde la consola`;
