import type { APIRoute } from 'astro';
import { PUBLIC_ORIGIN } from 'astro:env/server';
import { validate as isUuid } from 'uuid';
import { readSessionTokens } from '../../../../lib/auth/session-cookies';
import { buildScanPhotosUrl } from '../../../../lib/scans/api-urls';
import { errorResponse, isSameOriginRequest } from '../../../../lib/scans/bff-response';
import { relayPhoto } from '../../../../lib/scans/relay-photo';

export const prerender = false;

// The browser never calls the API: the middleware already confirmed the owner session
export const POST: APIRoute = async ({ request, params, cookies, url }) => {
  if (!isSameOriginRequest(request, url, { isMutation: true, publicOrigin: PUBLIC_ORIGIN })) return errorResponse(403);
  const { uuid } = params;
  if (!uuid || !isUuid(uuid)) return errorResponse(404);
  const { accessToken } = readSessionTokens(cookies);
  if (!accessToken) return errorResponse(401);
  return relayPhoto({ request, apiPhotosUrl: buildScanPhotosUrl(uuid), accessToken });
};
