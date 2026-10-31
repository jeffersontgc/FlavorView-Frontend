import { ApiError } from '@flavorview/utils/api-error';
import type { IconName } from '@flavorview/ui/icon-registry';
import type { DashboardStatsQuery } from '../../../graphql/generated/graphql';

export type DashboardStats = DashboardStatsQuery['dashboardStats'];

export type StatCard = { label: string; value: number; icon: IconName };

export const DASHBOARD_MESSAGES = {
  LOAD_FAILED: 'No se pudieron cargar las estadísticas. Inténtalo de nuevo.',
  NO_OWNER: 'Sin owner',
} as const;

export const buildStatCards = (stats: DashboardStats): StatCard[] => [
  { label: 'Restaurantes activos', value: stats.activeRestaurants, icon: 'store' },
  { label: 'Restaurantes inactivos', value: stats.inactiveRestaurants, icon: 'store' },
  { label: 'Platos', value: stats.totalDishes, icon: 'tag' },
];

export const buildRestaurantPath = (uuid: string): string => `/restaurants/${uuid}`;

// Only an unreachable API has a message safe and useful to show; anything else could leak internals
export const toDashboardErrorMessage = (error: unknown): string =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : DASHBOARD_MESSAGES.LOAD_FAILED;
