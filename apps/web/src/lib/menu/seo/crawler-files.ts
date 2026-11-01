import type { PublicMenuSlugsQuery } from '../../../../graphql/generated/graphql';
import { buildMenuUrl, normalizeSiteUrl } from './menu-urls';
import { DISALLOWED_PATHS, IMAGE_RESIZER_PATH, LINK_PREVIEW_CRAWLERS, SHARE_IMAGE_ROUTE_PREFIX, SITEMAP_PATH } from './seo-constants';

// The files crawlers read at the site root: sitemap.xml (every menu being served) and robots.txt

export type MenuRef = PublicMenuSlugsQuery['publicMenuSlugs'][number];

const XML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const XML_SPECIAL_CHARACTERS = /[&<>"']/g;
const WEB_PROTOCOLS = new Set(['https:', 'http:']);
const LINE_BREAK = '\n';

export const escapeXml = (text: string): string => text.replace(XML_SPECIAL_CHARACTERS, (character) => XML_ESCAPES[character] ?? character);

const isWebUrl = (url: string): boolean => URL.canParse(url) && WEB_PROTOCOLS.has(new URL(url).protocol);

// W3C datetime, as sitemaps want it; null when the API sent something unreadable
const toLastModified = (updatedAt: string): string | null => {
  const changedAtMs = Date.parse(updatedAt);
  return Number.isNaN(changedAtMs) ? null : new Date(changedAtMs).toISOString();
};

const buildUrlEntry = (siteUrl: string, ref: MenuRef): string => {
  const lastModified = toLastModified(ref.updatedAt);
  const lines = [
    '  <url>',
    `    <loc>${escapeXml(buildMenuUrl(siteUrl, ref.slug))}</loc>`,
    ...(lastModified ? [`    <lastmod>${lastModified}</lastmod>`] : []),
    ...(ref.coverImageUrl && isWebUrl(ref.coverImageUrl)
      ? ['    <image:image>', `      <image:loc>${escapeXml(ref.coverImageUrl)}</image:loc>`, '    </image:image>']
      : []),
    '  </url>',
  ];
  return lines.join(LINE_BREAK);
};

export const buildSitemapXml = (siteUrl: string, refs: readonly MenuRef[]): string =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...refs.map((ref) => buildUrlEntry(siteUrl, ref)),
    '</urlset>',
    '',
  ].join(LINE_BREAK);

// Production: menus are open, the resizer and API-like paths are closed, and the link-preview crawlers may also read
// the share images. A preview deployment closes everything (its pages are noindex as well)
export const buildRobotsTxt = (siteUrl: string, isIndexable: boolean): string => {
  if (!isIndexable) return ['User-agent: *', 'Disallow: /', ''].join(LINE_BREAK);
  return [
    'User-agent: *',
    'Allow: /menu/',
    ...DISALLOWED_PATHS.map((path) => `Disallow: ${path}`),
    '',
    ...LINK_PREVIEW_CRAWLERS.map((crawler) => `User-agent: ${crawler}`),
    'Allow: /menu/',
    `Allow: ${SHARE_IMAGE_ROUTE_PREFIX}/`,
    `Disallow: ${IMAGE_RESIZER_PATH}`,
    '',
    `Sitemap: ${normalizeSiteUrl(siteUrl)}${SITEMAP_PATH}`,
    '',
  ].join(LINE_BREAK);
};
