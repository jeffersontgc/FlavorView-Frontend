import type { APIRoute } from 'astro';
import { NOT_FOUND_STATUS, NO_STORE_CACHE_CONTROL, SHARED_CACHE_CONTROL } from '../../../lib/menu/constants';
import { getMenuIconUrl } from '../../../lib/menu/images/menu-image';
import { loadPublicMenu } from '../../../lib/menu/load-public-menu';
import { resolveBrandColor } from '../../../lib/menu/menu-view';
import { buildMenuDescription } from '../../../lib/menu/seo/menu-metadata';
import { MANIFEST_CONTENT_TYPE, MANIFEST_ICON_SIZES } from '../../../lib/menu/seo/seo-constants';
import { buildWebManifest, type ManifestIcon } from '../../../lib/menu/seo/web-manifest';

// The web app manifest of one menu (/menu/<slug>/manifest.webmanifest): its name, colors and logo icons
export const prerender = false;

const ICON_TYPE = 'image/png';
const ICON_PURPOSE = 'any';

const buildLogoIcons = async (logoUrl: string | null): Promise<ManifestIcon[]> => {
  if (!logoUrl) return [];
  const icons = await Promise.all(
    MANIFEST_ICON_SIZES.map(async (size): Promise<ManifestIcon | null> => {
      const src = await getMenuIconUrl(logoUrl, size);
      return src ? { src, sizes: `${size}x${size}`, type: ICON_TYPE, purpose: ICON_PURPOSE } : null;
    }),
  );
  return icons.filter((icon): icon is ManifestIcon => icon !== null);
};

export const GET: APIRoute = async ({ params, clientAddress }) => {
  const result = await loadPublicMenu(params.slug ?? '', () => clientAddress);
  if (result.kind !== 'menu') {
    return new Response(null, { status: NOT_FOUND_STATUS, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } });
  }
  const { menu } = result;
  const manifest = buildWebManifest({
    menuName: menu.name,
    menuSlug: menu.slug,
    description: buildMenuDescription(menu),
    brandColor: resolveBrandColor(menu.brandColor),
    icons: await buildLogoIcons(menu.logoUrl),
  });
  return new Response(JSON.stringify(manifest), {
    headers: { 'Content-Type': MANIFEST_CONTENT_TYPE, 'Cache-Control': SHARED_CACHE_CONTROL },
  });
};
