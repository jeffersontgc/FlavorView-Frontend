import type { APIRoute } from 'astro';
import { NO_STORE_CACHE_CONTROL } from '../../lib/menu/constants';
import { recordDishView } from '../../lib/menu/record-dish-view';

export const prerender = false;

const NO_CONTENT_STATUS = 204;

// Same-origin relay of a dish view to the API: always 204, so the menu never learns (or shows) what went wrong
export const POST: APIRoute = async ({ request, clientAddress }) => {
  await recordDishView(request, () => clientAddress);
  return new Response(null, { status: NO_CONTENT_STATUS, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } });
};
