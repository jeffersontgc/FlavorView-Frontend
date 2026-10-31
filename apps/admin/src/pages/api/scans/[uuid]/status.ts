import type { APIRoute } from 'astro';
import { PUBLIC_ORIGIN } from 'astro:env/server';
import { validate as isUuid } from 'uuid';
import { ApiError } from '@flavorview/utils/api-error';
import { MyDishScanDocument } from '../../../../../graphql/generated/graphql';
import { apiRequest } from '../../../../lib/api';
import { errorResponse, isSameOriginRequest, jsonResponse } from '../../../../lib/scans/bff-response';
import { toScanSnapshot } from '../../../../lib/scans/scan-snapshot';

export const prerender = false;

const STATUS_BY_API_CODE: Partial<Record<ApiError['code'], number>> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  BAD_REQUEST: 404,
  NETWORK_ERROR: 502,
};

const toErrorStatus = (error: unknown): number =>
  error instanceof ApiError ? (STATUS_BY_API_CODE[error.code] ?? 500) : 500;

// Slim view of the owner's scan for polling; another owner's scan is a 404 like an unknown one
export const GET: APIRoute = async ({ request, params, cookies, url }) => {
  if (!isSameOriginRequest(request, url, { isMutation: false, publicOrigin: PUBLIC_ORIGIN })) return errorResponse(403);
  const { uuid } = params;
  if (!uuid || !isUuid(uuid)) return errorResponse(404);
  try {
    const { data } = await apiRequest(MyDishScanDocument, { uuid }, { cookies });
    return jsonResponse(toScanSnapshot(data.myDishScan));
  } catch (error) {
    return errorResponse(toErrorStatus(error));
  }
};
