import type { APIRoute } from 'astro';
import { buildRobotsTxt } from '../lib/menu/seo/crawler-files';
import { ROBOTS_CACHE_CONTROL, TEXT_CONTENT_TYPE } from '../lib/menu/seo/seo-constants';
import { getSiteUrl, isIndexableSite } from '../lib/menu/seo/seo-env';

// Menus open to search engines on production, everything closed on a preview deployment
export const prerender = false;

export const GET: APIRoute = () =>
  new Response(buildRobotsTxt(getSiteUrl(), isIndexableSite()), {
    headers: { 'Content-Type': TEXT_CONTENT_TYPE, 'Cache-Control': ROBOTS_CACHE_CONTROL },
  });
