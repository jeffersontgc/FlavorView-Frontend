import { MENU_ROUTE_PREFIX } from '../constants';
import { buildDishHref, type PublicMenu } from '../menu-view';
import {
  MANIFEST_FILE_NAME,
  SHARE_IMAGE_DESIGN_VERSION,
  SHARE_IMAGE_EXTENSION,
  SHARE_IMAGE_ROUTE_PREFIX,
  SHARE_IMAGE_VERSION_PARAM,
  VERSION_RADIX,
} from './seo-constants';

// Absolute URLs of a menu, its dishes and their share images, always on the configured site (PUBLIC_SITE_URL)

const TRAILING_SLASHES = /\/+$/;

export const normalizeSiteUrl = (siteUrl: string): string => siteUrl.replace(TRAILING_SLASHES, '');

export const buildMenuPath = (menuSlug: string): string => `${MENU_ROUTE_PREFIX}/${encodeURIComponent(menuSlug)}`;

export const buildMenuUrl = (siteUrl: string, menuSlug: string): string =>
  `${normalizeSiteUrl(siteUrl)}${buildMenuPath(menuSlug)}`;

// The shared dish link: the menu with that dish's sheet open
export const buildDishUrl = (siteUrl: string, menuSlug: string, dishSlug: string): string =>
  `${buildMenuUrl(siteUrl, menuSlug)}${buildDishHref(dishSlug)}`;

export const buildManifestPath = (menuSlug: string): string => `${buildMenuPath(menuSlug)}/${MANIFEST_FILE_NAME}`;

// Changes with the card design and with any change to the menu (its updatedAt covers the restaurant, categories and
// dishes), so preview clients and CDNs fetch a new card instead of keeping the old one
export const buildShareImageVersion = (updatedAt: string): string => {
  const changedAtMs = Date.parse(updatedAt);
  return Number.isNaN(changedAtMs)
    ? SHARE_IMAGE_DESIGN_VERSION
    : `${SHARE_IMAGE_DESIGN_VERSION}-${changedAtMs.toString(VERSION_RADIX)}`;
};

const withVersion = (path: string, updatedAt: string): string =>
  `${path}${SHARE_IMAGE_EXTENSION}?${SHARE_IMAGE_VERSION_PARAM}=${buildShareImageVersion(updatedAt)}`;

export const buildMenuShareImageUrl = (siteUrl: string, menu: Pick<PublicMenu, 'slug' | 'updatedAt'>): string =>
  `${normalizeSiteUrl(siteUrl)}${withVersion(`${SHARE_IMAGE_ROUTE_PREFIX}/${encodeURIComponent(menu.slug)}`, menu.updatedAt)}`;

export const buildDishShareImageUrl = (
  siteUrl: string,
  menu: Pick<PublicMenu, 'slug' | 'updatedAt'>,
  dishSlug: string,
): string =>
  `${normalizeSiteUrl(siteUrl)}${withVersion(
    `${SHARE_IMAGE_ROUTE_PREFIX}/${encodeURIComponent(menu.slug)}/${encodeURIComponent(dishSlug)}`,
    menu.updatedAt,
  )}`;
