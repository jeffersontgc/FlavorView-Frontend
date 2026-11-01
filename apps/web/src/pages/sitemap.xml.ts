import type { APIRoute } from 'astro';
import { NO_STORE_CACHE_CONTROL, SERVICE_UNAVAILABLE_STATUS } from '../lib/menu/constants';
import { buildSitemapXml } from '../lib/menu/seo/crawler-files';
import { loadMenuIndex } from '../lib/menu/seo/load-menu-index';
import { SITEMAP_CACHE_CONTROL, XML_CONTENT_TYPE } from '../lib/menu/seo/seo-constants';
import { getSiteUrl } from '../lib/menu/seo/seo-env';

// Every menu being served, with its last change and its cover photo
export const prerender = false;

// Crawlers retry a 503 later; an empty sitemap would tell them every menu is gone
const RETRY_AFTER_SECONDS = '3600';

export const GET: APIRoute = async ({ clientAddress }) => {
  const refs = await loadMenuIndex(() => clientAddress);
  if (!refs) {
    return new Response(null, {
      status: SERVICE_UNAVAILABLE_STATUS,
      headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL, 'Retry-After': RETRY_AFTER_SECONDS },
    });
  }
  return new Response(buildSitemapXml(getSiteUrl(), refs), {
    headers: { 'Content-Type': XML_CONTENT_TYPE, 'Cache-Control': SITEMAP_CACHE_CONTROL },
  });
};
