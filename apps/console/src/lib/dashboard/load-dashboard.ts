import type { AstroCookies } from 'astro';
import { DashboardStatsDocument } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import { toDashboardErrorMessage, type DashboardStats } from './dashboard-view';

export type DashboardResult =
  | { stats: DashboardStats; errorMessage?: undefined }
  | { stats?: undefined; errorMessage: string };

export const loadDashboard = async (cookies: AstroCookies): Promise<DashboardResult> => {
  try {
    const { data } = await apiRequest(DashboardStatsDocument, {}, { cookies });
    return { stats: data.dashboardStats };
  } catch (error) {
    return { errorMessage: toDashboardErrorMessage(error) };
  }
};
