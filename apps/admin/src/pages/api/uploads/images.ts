import type { APIRoute } from 'astro';
import { FLAVORVIEW_API_URL, PUBLIC_ORIGIN } from 'astro:env/server';
import { relayImageUpload } from '@flavorview/utils/bff/image-upload-relay';
import { readSessionTokens } from '../../../lib/auth/session-cookies';

export const prerender = false;

// Restaurant images (logo, cover, dish photos), cropped by the browser; streamed to POST /uploads/images
export const POST: APIRoute = ({ request, cookies, url }) =>
  relayImageUpload({
    request,
    url,
    accessToken: readSessionTokens(cookies).accessToken,
    apiUrl: FLAVORVIEW_API_URL,
    publicOrigin: PUBLIC_ORIGIN,
  });
