import type { PublicMenuQuery } from '../../../graphql/generated/graphql';
import {
  ANDROID_USER_AGENT_PATTERN,
  APPROXIMATE_PREFIX,
  BRAND_SOFT_MIX,
  CURRENCY_SWITCH_ORDER,
  CURRENCY_SYMBOLS,
  DARK_BRAND_INK,
  DEFAULT_BRAND_COLOR,
  DISH_QUERY_PARAM,
  HEX_COLOR_PATTERN,
  IOS_USER_AGENT_PATTERN,
  LIGHT_BRAND_INK,
  MAC_USER_AGENT_PATTERN,
  MIN_TEXT_CONTRAST,
  MENU_DESCRIPTION_TEMPLATE,
  MENU_TITLE_SUFFIX,
  MONEY_LOCALE,
  SECTION_ID_PREFIX,
  TITLE_SEPARATOR,
} from './constants';

export type PublicMenu = PublicMenuQuery['publicMenu'];
export type MenuSection = PublicMenu['categories'][number];
export type MenuDish = MenuSection['dishes'][number];
export type MenuCurrency = PublicMenu['currency'];
export type ArPlatform = 'ios' | 'android' | 'other';

const RED_WEIGHT = 0.2126;
const GREEN_WEIGHT = 0.7152;
const BLUE_WEIGHT = 0.0722;
const CHANNEL_MAX = 255;
const CENTS = 100;

// Sections the diner sees: a category with no dishes is hidden
export const getVisibleSections = (menu: Pick<PublicMenu, 'categories'>): MenuSection[] =>
  menu.categories.filter((section) => section.dishes.length > 0);

// First letter of the name, for the logo placeholder
export const getInitials = (name: string): string => {
  const [firstLetter] = Array.from(name.trim());
  return firstLetter ? firstLetter.toLocaleUpperCase(MONEY_LOCALE) : '';
};

// Only a #RRGGBB value reaches the page's CSS variables; anything else falls back to the default accent
export const resolveBrandColor = (brandColor: string | null): string =>
  brandColor !== null && HEX_COLOR_PATTERN.test(brandColor) ? brandColor.toUpperCase() : DEFAULT_BRAND_COLOR;

const toLinearChannel = (channel: number): number => {
  const unit = channel / CHANNEL_MAX;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
};

const getRelativeLuminance = (hexColor: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) =>
    toLinearChannel(Number.parseInt(hexColor.slice(start, start + 2), 16)),
  );
  return RED_WEIGHT * red + GREEN_WEIGHT * green + BLUE_WEIGHT * blue;
};

const getContrastRatio = (firstHex: string, secondHex: string): number => {
  const [lighter = 0, darker = 0] = [getRelativeLuminance(firstHex), getRelativeLuminance(secondHex)].sort(
    (first, second) => second - first,
  );
  return (lighter + 0.05) / (darker + 0.05);
};

// Text color for a brand-colored surface: white when it reaches AA contrast, the palette ink otherwise
export const getBrandInk = (brandColor: string): string =>
  getContrastRatio(brandColor, LIGHT_BRAND_INK) >= MIN_TEXT_CONTRAST ? LIGHT_BRAND_INK : DARK_BRAND_INK;

// Prices are stored in the main currency; exchangeRate is main units per 1 unit of the secondary one
export const convertPrice = (
  price: number,
  menu: Pick<PublicMenu, 'currency' | 'exchangeRate'>,
  targetCurrency: MenuCurrency,
): number => (targetCurrency === menu.currency || menu.exchangeRate <= 0 ? price : price / menu.exchangeRate);

// "C$ 480" / "US$ 13.11": whole amounts without decimals, tabular numbers come from the CSS
export const formatMenuMoney = (amount: number, currency: MenuCurrency): string => {
  const rounded = Math.round(amount * CENTS) / CENTS;
  const fractionDigits = Number.isInteger(rounded) ? 0 : 2;
  const formatted = new Intl.NumberFormat(MONEY_LOCALE, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(rounded);
  return `${CURRENCY_SYMBOLS[currency]} ${formatted}`;
};

export const formatDishPrice = (
  price: number,
  menu: Pick<PublicMenu, 'currency' | 'exchangeRate'>,
  displayCurrency: MenuCurrency,
): string => formatMenuMoney(convertPrice(price, menu, displayCurrency), displayCurrency);

// The currency switch only exists when the restaurant accepts both, with a usable rate (without one, a price in the
// other currency would be the main amount under the wrong symbol)
export const canSwitchCurrency = (menu: Pick<PublicMenu, 'supportedCurrencies' | 'exchangeRate'>): boolean =>
  menu.exchangeRate > 0 && menu.supportedCurrencies.includes('NIO') && menu.supportedCurrencies.includes('USD');

// The 3D mark and the viewer need the web model
export const hasViewerModel = (dish: Pick<MenuDish, 'modelGlbUrl'>): boolean => Boolean(dish.modelGlbUrl);

// Quick Look needs the .usdz (ios-src); Scene Viewer needs the .glb (ar-modes)
export const canViewInAr = (dish: Pick<MenuDish, 'modelGlbUrl' | 'modelUsdzUrl'>, platform: ArPlatform): boolean => {
  if (platform === 'ios') return Boolean(dish.modelUsdzUrl);
  if (platform === 'android') return Boolean(dish.modelGlbUrl);
  return false;
};

const toHexChannel = (channel: number): string => Math.round(channel).toString(16).padStart(2, '0');

// sRGB approximation of --color-brand-soft (the brand mixed into white), enough to check text contrast on it
const getBrandSoftColor = (brandColor: string): string =>
  `#${[1, 3, 5]
    .map((start) => {
      const channel = Number.parseInt(brandColor.slice(start, start + 2), 16);
      return toHexChannel(channel * BRAND_SOFT_MIX + CHANNEL_MAX * (1 - BRAND_SOFT_MIX));
    })
    .join('')}`;

// Brand-colored small text (the 3D mark) on its soft tint: the brand itself when it reaches AA, the palette ink otherwise
export const getBrandTextColor = (brandColor: string): string =>
  getContrastRatio(brandColor, getBrandSoftColor(brandColor)) >= MIN_TEXT_CONTRAST ? brandColor : DARK_BRAND_INK;

// A dish row links to its sheet: shareable, and rendered open by the server when JavaScript is off
export const buildDishHref = (dishSlug: string): string => `?${DISH_QUERY_PARAM}=${encodeURIComponent(dishSlug)}`;

// "Managua" (or the country when the city is missing), shown under the restaurant name
export const getMenuPlace = (menu: Pick<PublicMenu, 'city' | 'country'>): string => menu.city ?? menu.country ?? '';

// Meta description of a menu page: "Menú de La Casona en Granada. …" (the same place the cover shows)
export const buildMenuDescription = (menu: Pick<PublicMenu, 'name' | 'city' | 'country'>): string => {
  const place = getMenuPlace(menu);
  return MENU_DESCRIPTION_TEMPLATE.replace('{name}', () => menu.name).replace('{place}', () => (place ? ` en ${place}` : ''));
};

// Anchor of a category section: prefixed, so a category slug never collides with the page's own ids (fv-menu…)
export const buildSectionId = (categorySlug: string): string => `${SECTION_ID_PREFIX}${categorySlug}`;

export type DishOption = MenuDish['options'][number];
// One server-rendered variant of a price: shown while `displayCurrency` is the chosen one (null: always shown)
export type PriceVariant = { displayCurrency: MenuCurrency | null; label: string };
export type PriceKind = 'price' | 'approximate';

// The dish of a `?plato=<slug>` link, among the dishes the diner can see
export const findDishBySlug = (sections: MenuSection[], dishSlug: string | null): MenuDish | null => {
  if (!dishSlug) return null;
  return sections.flatMap((section) => section.dishes).find((dish) => dish.slug === dishSlug) ?? null;
};

export const getOtherCurrency = (currency: MenuCurrency): MenuCurrency =>
  CURRENCY_SWITCH_ORDER.find((candidate) => candidate !== currency) ?? currency;

// Every price is rendered in both currencies and CSS shows the one matching <html data-currency>, so a remembered
// choice applies before the first paint. 'price' is in the display currency; 'approximate' is "≈" in the other one.
export const getPriceVariants = (
  amount: number,
  menu: Pick<PublicMenu, 'currency' | 'exchangeRate' | 'supportedCurrencies'>,
  kind: PriceKind,
  prefix = '',
): PriceVariant[] => {
  if (!canSwitchCurrency(menu)) {
    return kind === 'price' ? [{ displayCurrency: null, label: `${prefix}${formatDishPrice(amount, menu, menu.currency)}` }] : [];
  }
  return CURRENCY_SWITCH_ORDER.map((displayCurrency) => {
    const shownCurrency = kind === 'price' ? displayCurrency : getOtherCurrency(displayCurrency);
    const label = formatDishPrice(amount, menu, shownCurrency);
    return { displayCurrency, label: kind === 'price' ? `${prefix}${label}` : `${APPROXIMATE_PREFIX}${label}` };
  });
};

// "Elige 1" / "Elige 1 a 3" for a required choice, "Opcional" / "Opcional · hasta 2" otherwise (informative only)
export const getOptionRuleLabel = (option: Pick<DishOption, 'minSelections' | 'maxSelections'>): string => {
  const { minSelections, maxSelections } = option;
  if (minSelections > 0) {
    return minSelections >= maxSelections ? `Elige ${minSelections}` : `Elige ${minSelections} a ${maxSelections}`;
  }
  return maxSelections > 1 ? `Opcional · hasta ${maxSelections}` : 'Opcional';
};

// Platform for the AR decision (canViewInAr): Quick Look on iPhone and iPad, Scene Viewer on Android
export const detectArPlatform = (userAgent: string, maxTouchPoints: number): ArPlatform => {
  if (IOS_USER_AGENT_PATTERN.test(userAgent)) return 'ios';
  if (MAC_USER_AGENT_PATTERN.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (ANDROID_USER_AGENT_PATTERN.test(userAgent)) return 'android';
  return 'other';
};

// Page titles: the menu, and a dish whose sheet is open (a shared `?plato=` link previews that dish)
export const buildMenuPageTitle = (menuName: string): string => `${menuName}${MENU_TITLE_SUFFIX}`;

export const buildDishPageTitle = (dishName: string, menuName: string): string =>
  `${dishName}${TITLE_SEPARATOR}${menuName}`;
