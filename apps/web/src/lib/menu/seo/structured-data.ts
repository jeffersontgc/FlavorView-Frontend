import { serializeJsonForScript } from '@flavorview/utils/script-json';
import { getDishPhotoUrls } from '../dish-gallery';
import { buildSectionId, getVisibleSections, type MenuDish, type MenuSection, type PublicMenu } from '../menu-view';
import { formatPriceRange, normalizeWhitespace } from './menu-metadata';
import { buildDishUrl, buildMenuUrl } from './menu-urls';
import {
  GLB_MEDIA_TYPE,
  IN_STOCK,
  MENU_BREADCRUMB_NAME,
  MENU_TITLE_PREFIX,
  NICARAGUA_COUNTRY_CODE,
  NICARAGUA_NAMES,
  OUT_OF_STOCK,
  SCHEMA_CONTEXT,
  SITE_LANGUAGE,
  USDZ_MEDIA_TYPE,
} from './seo-constants';

// schema.org JSON-LD of a menu page: the Restaurant with its Menu (sections, items, offers) and a BreadcrumbList.
// Optional fields are left out instead of sent empty; prices go in the main currency, as stored.

type JsonLdNode = { [key: string]: JsonLdValue };
type JsonLdValue = string | number | JsonLdNode | JsonLdValue[];

export type StructuredDataInput = {
  menu: PublicMenu;
  siteUrl: string;
  // The dish of a `?plato=` page: its breadcrumb goes down to it
  openDish: Pick<MenuDish, 'name' | 'slug'> | null;
  // The menu's share card: the restaurant's image when it has no cover or logo
  shareImageUrl: string;
};

const CENTS = 100;
const DIACRITICS = /\p{Diacritic}/gu;

// Drops the keys whose value is missing, so the output never carries `null` or empty strings
const compact = (node: Record<string, JsonLdValue | null | undefined>): JsonLdNode =>
  Object.fromEntries(
    Object.entries(node).filter((entry): entry is [string, JsonLdValue] => entry[1] !== null && entry[1] !== undefined && entry[1] !== ''),
  );

const toOptionalText = (text: string | null): string | null => (text ? normalizeWhitespace(text) : null);

// "Nicaragua" (any case or accents) becomes its ISO 3166 code; any other country stays as typed
export const toCountryCode = (country: string | null): string | null => {
  if (!country) return null;
  const normalized = country.normalize('NFD').replace(DIACRITICS, '').trim().toLowerCase();
  return NICARAGUA_NAMES.has(normalized) ? NICARAGUA_COUNTRY_CODE : normalizeWhitespace(country);
};

const buildAddress = (menu: Pick<PublicMenu, 'address' | 'city' | 'country'>): JsonLdNode | null => {
  if (!menu.address && !menu.city && !menu.country) return null;
  return compact({
    '@type': 'PostalAddress',
    streetAddress: toOptionalText(menu.address),
    addressLocality: toOptionalText(menu.city),
    addressCountry: toCountryCode(menu.country),
  });
};

const roundPrice = (price: number): number => Math.round(price * CENTS) / CENTS;

const build3dModel = (dish: MenuDish): JsonLdNode | null => {
  if (!dish.modelGlbUrl) return null;
  const encodings = [
    { contentUrl: dish.modelGlbUrl, encodingFormat: GLB_MEDIA_TYPE },
    ...(dish.modelUsdzUrl ? [{ contentUrl: dish.modelUsdzUrl, encodingFormat: USDZ_MEDIA_TYPE }] : []),
  ];
  return {
    '@type': '3DModel',
    name: `Modelo 3D de ${normalizeWhitespace(dish.name)}`,
    encoding: encodings.map((encoding) => ({ '@type': 'MediaObject', ...encoding })),
  };
};

const buildDishImages = (dish: MenuDish): string[] | null => {
  const photoUrls = getDishPhotoUrls(dish);
  return photoUrls.length > 0 ? photoUrls : null;
};

const buildMenuItem = (dish: MenuDish, menu: PublicMenu, siteUrl: string): JsonLdNode =>
  compact({
    '@type': 'MenuItem',
    name: normalizeWhitespace(dish.name),
    description: toOptionalText(dish.description),
    url: buildDishUrl(siteUrl, menu.slug, dish.slug),
    // Every photo of the dish, the main one first (the share card keeps only the main one)
    image: buildDishImages(dish),
    offers: {
      '@type': 'Offer',
      price: roundPrice(dish.price),
      priceCurrency: menu.currency,
      availability: dish.isAvailable ? IN_STOCK : OUT_OF_STOCK,
    },
    subjectOf: build3dModel(dish),
  });

const buildMenuSection = (section: MenuSection, menu: PublicMenu, siteUrl: string): JsonLdNode =>
  compact({
    '@type': 'MenuSection',
    name: normalizeWhitespace(section.name),
    description: toOptionalText(section.description),
    url: `${buildMenuUrl(siteUrl, menu.slug)}#${buildSectionId(section.slug)}`,
    hasMenuItem: section.dishes.map((dish) => buildMenuItem(dish, menu, siteUrl)),
  });

const buildListItem = (position: number, name: string, url?: string): JsonLdNode =>
  compact({ '@type': 'ListItem', position, name, item: url });

// Menu: "La Casona › Menú". Dish: "La Casona › <category> › <dish>"
const buildBreadcrumbs = ({ menu, siteUrl, openDish }: StructuredDataInput): JsonLdNode => {
  const menuUrl = buildMenuUrl(siteUrl, menu.slug);
  const restaurantCrumb = buildListItem(1, normalizeWhitespace(menu.name), menuUrl);
  const section = openDish
    ? getVisibleSections(menu).find((candidate) => candidate.dishes.some((dish) => dish.slug === openDish.slug))
    : undefined;
  const itemListElement =
    openDish && section
      ? [
          restaurantCrumb,
          buildListItem(2, normalizeWhitespace(section.name), `${menuUrl}#${buildSectionId(section.slug)}`),
          buildListItem(3, normalizeWhitespace(openDish.name), buildDishUrl(siteUrl, menu.slug, openDish.slug)),
        ]
      : [restaurantCrumb, buildListItem(2, MENU_BREADCRUMB_NAME)];
  return { '@type': 'BreadcrumbList', itemListElement };
};

export const buildMenuStructuredData = (input: StructuredDataInput): JsonLdNode => {
  const { menu, siteUrl, shareImageUrl } = input;
  const menuUrl = buildMenuUrl(siteUrl, menu.slug);
  const images = [menu.coverImageUrl, menu.logoUrl].filter((url): url is string => Boolean(url));
  const restaurant = compact({
    '@type': 'Restaurant',
    '@id': `${menuUrl}#restaurant`,
    name: normalizeWhitespace(menu.name),
    url: menuUrl,
    image: images.length > 0 ? images : [shareImageUrl],
    logo: menu.logoUrl,
    address: buildAddress(menu),
    telephone: toOptionalText(menu.phone),
    priceRange: formatPriceRange(menu),
    currenciesAccepted: menu.supportedCurrencies.join(', '),
    hasMenu: {
      '@type': 'Menu',
      '@id': `${menuUrl}#menu`,
      name: `${MENU_TITLE_PREFIX}${normalizeWhitespace(menu.name)}`,
      url: menuUrl,
      inLanguage: SITE_LANGUAGE,
      hasMenuSection: getVisibleSections(menu).map((section) => buildMenuSection(section, menu, siteUrl)),
    },
  });
  return { '@context': SCHEMA_CONTEXT, '@graph': [restaurant, buildBreadcrumbs(input)] };
};

// The <script type="application/ld+json"> body: owner-typed names can never close the script element
export const serializeStructuredData = (data: JsonLdNode): string => serializeJsonForScript(data);
