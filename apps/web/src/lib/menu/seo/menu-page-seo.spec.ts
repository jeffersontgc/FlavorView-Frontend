import { describe, expect, it } from 'vitest';
import { buildDish, buildMenu, buildSection } from '../test-data/public-menu';
import { buildMenuPageSeo, buildStatusPageSeo } from './menu-page-seo';
import { buildShareImageVersion, buildMenuUrl, normalizeSiteUrl } from './menu-urls';
import { buildWebManifest } from './web-manifest';

const SITE = 'https://flavorview-menu.vercel.app';
const CHURRASCO = buildDish({ name: 'Churrasco', slug: 'churrasco', description: 'Corte de res a la parrilla', price: 480 });
const MENU = buildMenu({ categories: [buildSection({ dishes: [CHURRASCO] })] });
// 2026-10-30T15:00:00.000Z, the test menu's updatedAt, in base 36
const MENU_VERSION = `1-${Date.parse('2026-10-30T15:00:00.000Z').toString(36)}`;

describe('menu page metadata', () => {
  it('canonicalizes to the production site and shares the branded menu card', () => {
    const seo = buildMenuPageSeo({ menu: MENU, openDish: null, siteUrl: `${SITE}/`, isIndexable: true });

    expect(seo).toMatchObject({
      title: 'Menú de La Casona en Granada · Precios y fotos',
      robots: 'index, follow, max-image-preview:large',
      canonicalUrl: `${SITE}/menu/la-casona`,
      manifestPath: '/menu/la-casona/manifest.webmanifest',
      shareImage: {
        url: `${SITE}/og/menu/la-casona.jpg?v=${MENU_VERSION}`,
        width: 1200,
        height: 630,
        type: 'image/jpeg',
        alt: 'Menú de La Casona en Granada',
      },
    });
    expect(JSON.parse(seo.jsonLd ?? '')).toHaveProperty('@graph');
  });

  it('previews and canonicalizes a dish link to that dish', () => {
    const seo = buildMenuPageSeo({ menu: MENU, openDish: CHURRASCO, siteUrl: SITE, isIndexable: true });

    expect(seo.title).toBe('Churrasco · La Casona');
    expect(seo.description.startsWith('Corte de res a la parrilla. C$ 480 en La Casona, Granada.')).toBe(true);
    expect(seo.canonicalUrl).toBe(`${SITE}/menu/la-casona?plato=churrasco`);
    expect(seo.shareImage).toMatchObject({ url: `${SITE}/og/menu/la-casona/churrasco.jpg?v=${MENU_VERSION}`, alt: 'Churrasco – La Casona' });
  });

  it('keeps a preview deployment out of the index', () => {
    expect(buildMenuPageSeo({ menu: MENU, openDish: null, siteUrl: SITE, isIndexable: false }).robots).toBe('noindex, nofollow');
  });

  it('never indexes nor shares a status page', () => {
    expect(buildStatusPageSeo(true)).toMatchObject({ robots: 'noindex', canonicalUrl: null, shareImage: null, jsonLd: null, manifestPath: null });
  });
});

describe('menu URLs', () => {
  it('trims trailing slashes of the site and encodes slugs', () => {
    expect(normalizeSiteUrl('https://menu.example.com///')).toBe('https://menu.example.com');
    expect(buildMenuUrl('https://menu.example.com/', 'la casona')).toBe('https://menu.example.com/menu/la%20casona');
  });

  it('versions the share image by the menu change, and by the design alone when the date is unreadable', () => {
    expect(buildShareImageVersion('2026-10-30T15:00:00.000Z')).toBe(MENU_VERSION);
    expect(buildShareImageVersion('2026-10-30T15:00:01.000Z')).not.toBe(MENU_VERSION);
    expect(buildShareImageVersion('not a date')).toBe('1');
  });
});

describe('web app manifest', () => {
  it('opens the restaurant menu in its colors, with the logo icons', () => {
    const icons = [{ src: '/_image?x', sizes: '192x192', type: 'image/png', purpose: 'any' }];

    expect(buildWebManifest({ menuName: 'Restaurante La Casona', menuSlug: 'la-casona', description: 'Menú', brandColor: '#B4441F', icons })).toEqual({
      name: 'Restaurante La Casona · Menú',
      short_name: 'Restaurante…',
      description: 'Menú',
      lang: 'es',
      start_url: '/menu/la-casona',
      scope: '/menu/la-casona',
      display: 'standalone',
      theme_color: '#B4441F',
      background_color: '#FBF8F3',
      icons,
    });
  });

  it('uses the site icon without a logo', () => {
    const manifest = buildWebManifest({ menuName: 'Ñandú', menuSlug: 'nandu', description: 'Menú', brandColor: '#F2C94C', icons: [] });

    expect(manifest.short_name).toBe('Ñandú');
    expect(manifest.icons).toEqual([{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }]);
  });
});
