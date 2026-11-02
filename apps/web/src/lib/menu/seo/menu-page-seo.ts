import { getMenuPlace, type MenuDish, type PublicMenu } from '../menu-view';
import {
  buildDishDescription,
  buildDishTitle,
  buildMenuDescription,
  buildMenuTitle,
  getRobotsDirective,
  normalizeWhitespace,
} from './menu-metadata';
import { buildDishShareImageUrl, buildDishUrl, buildManifestPath, buildMenuShareImageUrl, buildMenuUrl } from './menu-urls';
import {
  FALLBACK_PAGE_DESCRIPTION,
  FALLBACK_PAGE_TITLE,
  LANGUAGE_VARIANT_ROBOTS,
  MENU_TITLE_PREFIX,
  PLACE_PREFIX,
  SHARE_IMAGE_HEIGHT,
  SHARE_IMAGE_TYPE,
  SHARE_IMAGE_WIDTH,
} from './seo-constants';
import { buildMenuStructuredData, serializeStructuredData } from './structured-data';

// Everything the <head> of a menu page says to search engines and link previews

export type ShareImage = { url: string; width: number; height: number; type: string; alt: string };

export type PageSeo = {
  title: string;
  description: string;
  robots: string;
  // Absolute; null on status pages (they are not indexed)
  canonicalUrl: string | null;
  shareImage: ShareImage | null;
  // Body of the JSON-LD script, already safe inside <script>
  jsonLd: string | null;
  manifestPath: string | null;
};

type MenuPageInput = {
  menu: PublicMenu;
  // The dish of `?plato=<slug>`: the page then previews and canonicalizes to that dish
  openDish: MenuDish | null;
  siteUrl: string;
  isIndexable: boolean;
  // The URL carries `?lang`: a variant of the page, kept out of the index (the canonical is the Spanish URL)
  hasLanguageParam?: boolean;
};

const buildShareImage = (url: string, alt: string): ShareImage => ({
  url,
  width: SHARE_IMAGE_WIDTH,
  height: SHARE_IMAGE_HEIGHT,
  type: SHARE_IMAGE_TYPE,
  alt,
});

// "Menú de La Casona en Granada" / "Churrasco – La Casona"
const buildMenuImageAlt = (menu: Pick<PublicMenu, 'name' | 'city' | 'country'>): string => {
  const place = getMenuPlace(menu);
  return `${MENU_TITLE_PREFIX}${normalizeWhitespace(menu.name)}${place ? `${PLACE_PREFIX}${normalizeWhitespace(place)}` : ''}`;
};

export const buildDishImageAlt = (dishName: string, menuName: string): string =>
  `${normalizeWhitespace(dishName)} – ${normalizeWhitespace(menuName)}`;

// A dish link canonicalizes to itself (not to the menu): it has its own title, description and image, it is the URL
// people share, and Facebook re-reads og:url, so pointing it at the menu would turn every shared dish into the menu
export const buildMenuPageSeo = ({ menu, openDish, siteUrl, isIndexable, hasLanguageParam = false }: MenuPageInput): PageSeo => {
  const menuShareImageUrl = buildMenuShareImageUrl(siteUrl, menu);
  const structuredData = buildMenuStructuredData({ menu, siteUrl, openDish, shareImageUrl: menuShareImageUrl });
  const shared = {
    robots: hasLanguageParam && isIndexable ? LANGUAGE_VARIANT_ROBOTS : getRobotsDirective({ hasMenu: true, isIndexable }),
    jsonLd: serializeStructuredData(structuredData),
    manifestPath: buildManifestPath(menu.slug),
  };
  if (openDish) {
    return {
      ...shared,
      title: buildDishTitle(openDish.name, menu.name),
      description: buildDishDescription(menu, openDish),
      canonicalUrl: buildDishUrl(siteUrl, menu.slug, openDish.slug),
      shareImage: buildShareImage(
        buildDishShareImageUrl(siteUrl, menu, openDish.slug),
        buildDishImageAlt(openDish.name, menu.name),
      ),
    };
  }
  return {
    ...shared,
    title: buildMenuTitle(menu),
    description: buildMenuDescription(menu),
    canonicalUrl: buildMenuUrl(siteUrl, menu.slug),
    shareImage: buildShareImage(menuShareImageUrl, buildMenuImageAlt(menu)),
  };
};

// Not found, unavailable, API down: never indexed, nothing to share
export const buildStatusPageSeo = (isIndexable: boolean): PageSeo => ({
  title: FALLBACK_PAGE_TITLE,
  description: FALLBACK_PAGE_DESCRIPTION,
  robots: getRobotsDirective({ hasMenu: false, isIndexable }),
  canonicalUrl: null,
  shareImage: null,
  jsonLd: null,
  manifestPath: null,
});
