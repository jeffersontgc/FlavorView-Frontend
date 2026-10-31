import type { AstroCookies } from 'astro';
import { ApiError } from '@flavorview/utils/api-error';
import {
  MenuDishDocument,
  MyArQuotaDocument,
  MyDishScansDocument,
  type DishScanFieldsFragment,
  type MenuDishQuery,
} from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import type { ArQuotaView } from './scan-entry';

export type ScanDish = MenuDishQuery['myDish'];

export type DishScanContext = { dish: ScanDish; quota: ArQuotaView; scans: DishScanFieldsFragment[] };

export type DishScanContextResult =
  | { kind: 'found'; context: DishScanContext }
  | { kind: 'not-found' }
  | { kind: 'error'; errorMessage: string };

export type ScanCardData = { quota: ArQuotaView; scans: DishScanFieldsFragment[] };

const LOAD_MESSAGES = {
  PAGE_FAILED: 'No se pudo cargar el escaneo de este plato. Inténtalo de nuevo.',
} as const;

// Only an unreachable API has a message safe and useful to show; anything else could leak internals
const toLoadErrorMessage = (error: unknown): string =>
  error instanceof ApiError && error.code === 'NETWORK_ERROR' ? error.message : LOAD_MESSAGES.PAGE_FAILED;

const fetchScanCardData = async (cookies: AstroCookies, dishUuid: string): Promise<ScanCardData> => {
  const context = { cookies };
  const [quotaResponse, scansResponse] = await Promise.all([
    apiRequest(MyArQuotaDocument, {}, context),
    apiRequest(MyDishScansDocument, { dishUuid }, context),
  ]);
  return { quota: quotaResponse.data.myArQuota, scans: scansResponse.data.myDishScans };
};

// Everything the scan page needs, in one parallel round: the dish, the restaurant's 3D quota and the dish's scans
export const loadDishScanContext = async (cookies: AstroCookies, dishUuid: string): Promise<DishScanContextResult> => {
  try {
    const [dishResponse, cardData] = await Promise.all([
      apiRequest(MenuDishDocument, { uuid: dishUuid }, { cookies }),
      fetchScanCardData(cookies, dishUuid),
    ]);
    return { kind: 'found', context: { dish: dishResponse.data.myDish, ...cardData } };
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return { kind: 'not-found' };
    return { kind: 'error', errorMessage: toLoadErrorMessage(error) };
  }
};

export type ScanCardResult = { kind: 'none' } | { kind: 'loaded'; data: ScanCardData } | { kind: 'error' };

// The inspector card is secondary to the dish form: a failure only turns the card into a retry hint
export const loadScanCard = async (cookies: AstroCookies, dishUuid: string | undefined): Promise<ScanCardResult> => {
  if (!dishUuid) return { kind: 'none' };
  try {
    return { kind: 'loaded', data: await fetchScanCardData(cookies, dishUuid) };
  } catch {
    return { kind: 'error' };
  }
};
