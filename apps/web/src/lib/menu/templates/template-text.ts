import type { PublicMenu } from '../menu-view';
import { MOSAICO_DISH_COUNT_LABEL, RETRO_TAGLINE } from './template-copy';

const LOCATION_SEPARATOR = ', ';
const TAGLINE_SEPARATOR = ' · ';

// "Managua, Nicaragua"; only the part the restaurant has, or '' with neither
export const formatMenuLocation = (menu: Pick<PublicMenu, 'city' | 'country'>): string =>
  [menu.city, menu.country].filter((part): part is string => Boolean(part)).join(LOCATION_SEPARATOR);

// Retro's line under the name: "Sabor de siempre · Managua" (the country when the city is missing)
export const buildRetroTagline = (menu: Pick<PublicMenu, 'city' | 'country'>): string => {
  const place = menu.city ?? menu.country;
  return place ? `${RETRO_TAGLINE}${TAGLINE_SEPARATOR}${place}` : RETRO_TAGLINE;
};

// Spanish plural rules (one / other) until the i18n task moves the copy to the translator
const DISH_COUNT_PLURAL_RULES = new Intl.PluralRules('es');

// Mosaico's category block: "1 plato", "4 platos"
export const formatDishCount = (count: number): string =>
  `${count} ${DISH_COUNT_PLURAL_RULES.select(count) === 'one' ? MOSAICO_DISH_COUNT_LABEL.one : MOSAICO_DISH_COUNT_LABEL.other}`;

// Feed's corner mark on a post with several photos: the feed shows the first one ("1/3")
export const formatPhotoCounter = (photoCount: number): string => `1/${photoCount}`;
