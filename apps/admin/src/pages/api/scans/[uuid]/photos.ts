import type { APIRoute } from 'astro';
import { PUBLIC_ORIGIN } from 'astro:env/server';
import { validate as isUuid } from 'uuid';
import { readSessionTokens } from '../../../../lib/auth/session-cookies';
import { errorResponse, isSameOriginRequest } from '@flavorview/utils/bff/bff-response';
import { relayMultipart } from '@flavorview/utils/bff/multipart-relay';
import { buildScanPhotosUrl } from '../../../../lib/scans/api-urls';
import { MAX_PHOTO_BODY_BYTES } from '../../../../lib/scans/scan-constants';

export const prerender = false;

// The browser never calls the API: the middleware already confirmed the owner session
export const POST: APIRoute = async ({ request, params, cookies, url }) => {
  if (!isSameOriginRequest(request, url, { isMutation: true, publicOrigin: PUBLIC_ORIGIN })) return errorResponse(403);
  const { uuid } = params;
  if (!uuid || !isUuid(uuid)) return errorResponse(404);
  const { accessToken } = readSessionTokens(cookies);
  if (!accessToken) return errorResponse(401);
  return relayMultipart({ request, apiUrl: buildScanPhotosUrl(uuid), accessToken, maxBodyBytes: MAX_PHOTO_BODY_BYTES });
};
