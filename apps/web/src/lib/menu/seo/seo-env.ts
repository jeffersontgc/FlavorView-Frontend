import { PUBLIC_SITE_URL, VERCEL_ENV } from 'astro:env/server';
import { isIndexableDeployment } from './menu-metadata';
import { normalizeSiteUrl } from './menu-urls';

// Runtime settings of the search and share metadata

// The production site (PUBLIC_SITE_URL), never the request host: a preview deployment canonicalizes to production
export const getSiteUrl = (): string => normalizeSiteUrl(PUBLIC_SITE_URL);

// false on Vercel preview and development deployments
export const isIndexableSite = (): boolean => isIndexableDeployment(VERCEL_ENV);
