import type { OwnersQuery } from '../../../graphql/generated/graphql';
import { PAGE_PARAM, parsePageParam, SEARCH_MAX_LENGTH, SEARCH_PARAM } from '../restaurants/restaurants-view';

export type OwnersPage = OwnersQuery['owners'];
export type OwnerStateParam = 'active' | 'inactive';
export type OwnersParams = { search: string; state?: OwnerStateParam; page: number };

export const USERS_PATH = '/users';
export const OWNER_STATE_PARAM = 'isActive';
export const OWNER_TABLE_HEADERS = ['Nombre', 'Correo', 'Restaurante', 'Estado', 'Último acceso', 'Acciones'];

export const OWNER_STATE_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'true', label: 'Activos' },
  { value: 'false', label: 'Dados de baja' },
];

export const OWNERS_MESSAGES = {
  LOAD_FAILED: 'No se pudieron cargar los usuarios. Inténtalo de nuevo.',
  NO_RESTAURANT: 'Sin restaurante',
  NEVER_LOGGED_IN: 'Nunca',
  ACTIVE: 'Activo',
  DEACTIVATED: 'Dado de baja',
  DEACTIVATE: 'Dar de baja',
  REACTIVATE: 'Reactivar',
  INVALID_OWNER: 'Usuario no válido',
  ACTION_FAILED: 'No se pudo completar la acción. Inténtalo de nuevo.',
} as const;

// Only the two literal values are valid; anything else in the URL is ignored
const parseOwnerState = (value: string | null): OwnerStateParam | undefined => {
  if (value === 'true') return 'active';
  if (value === 'false') return 'inactive';
  return undefined;
};

export const parseOwnersParams = (searchParams: URLSearchParams): OwnersParams => ({
  search: (searchParams.get(SEARCH_PARAM) ?? '').trim().slice(0, SEARCH_MAX_LENGTH),
  state: parseOwnerState(searchParams.get(OWNER_STATE_PARAM)),
  page: parsePageParam(searchParams.get(PAGE_PARAM)),
});

export const toOwnersFilter = ({ search, state }: OwnersParams): { search?: string; isActive?: boolean } => ({
  search: search || undefined,
  isActive: state === undefined ? undefined : state === 'active',
});

export const hasOwnersFilters = ({ search, state }: OwnersParams): boolean => Boolean(search || state);

export const toOwnerStateValue = (state?: OwnerStateParam): string =>
  state === undefined ? '' : String(state === 'active');

export const buildOwnersHref = (params: OwnersParams, page: number): string => {
  const query = new URLSearchParams();
  if (params.search) query.set(SEARCH_PARAM, params.search);
  if (params.state) query.set(OWNER_STATE_PARAM, toOwnerStateValue(params.state));
  if (page > 1) query.set(PAGE_PARAM, String(page));
  const queryString = query.toString();
  return queryString ? `${USERS_PATH}?${queryString}` : USERS_PATH;
};

export const buildDeactivateOwnerMessage = (ownerName: string, restaurantName?: string): string =>
  restaurantName
    ? `${ownerName} no podrá entrar a su panel y el menú de ${restaurantName} dejará de mostrarse`
    : `${ownerName} no podrá entrar a su panel`;

export const buildOwnersEmptyState = (params: OwnersParams, isOutOfRange: boolean) => {
  if (isOutOfRange) {
    return { title: 'Esta página no existe', actionLabel: 'Volver a la página 1', href: buildOwnersHref(params, 1) };
  }
  return hasOwnersFilters(params)
    ? { title: 'Ningún usuario coincide con los filtros', actionLabel: 'Limpiar filtros', href: USERS_PATH }
    : { title: 'Todavía no hay usuarios', actionLabel: 'Ver restaurantes', href: '/restaurants' };
};
