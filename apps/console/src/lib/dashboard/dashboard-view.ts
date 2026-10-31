import { ApiError } from '@flavorview/utils/api-error';
import type { IconName } from '@flavorview/ui/icon-registry';
import type { DashboardStatsQuery } from '../../../graphql/generated/graphql';

export type DashboardStats = DashboardStatsQuery['dashboardStats'];
export type LatestRestaurant = DashboardStats['latestRestaurants'][number];

export type StatCard = { label: string; value: number; icon: IconName };
export type RestaurantState = { label: string; tone: 'success' | 'danger' };

export const DASHBOARD_MESSAGES = {
  LOAD_FAILED: 'No se pudieron cargar las estadísticas. Inténtalo de nuevo.',
  NO_OWNER: 'Sin owner',
} as const;

const ACTIVE_STATE: RestaurantState = { label: 'Activo', tone: 'success' };
const INACTIVE_STATE: RestaurantState = { label: 'Inactivo', tone: 'danger' };

export const buildStatCards = (stats: DashboardStats): StatCard[] => [
  { label: 'Restaurantes activos', value: stats.activeRestaurants, icon: 'store' },
  { label: 'Restaurantes inactivos', value: stats.inactiveRestaurants, icon: 'store' },
  { label: 'Platos', value: stats.totalDishes, icon: 'tag' },
];

// A restaurant is active only when both the flag and the status say so
export const getRestaurantState = ({ isActive, status }: Pick<LatestRestaurant, 'isActive' | 'status'>): RestaurantState =>
  isActive && status === 'ACTIVE' ? ACTIVE_STATE : INACTIVE_STATE;

export const buildRestaurantPath = (uuid: string): string => `/restaurants/${uuid}`;

// Only an unreachable API has a message safe and useful to show; anything else could leak internals
export const toDashboardErrorMessage = (error: unknown): string =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : DASHBOARD_MESSAGES.LOAD_FAILED;
