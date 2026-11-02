import type { TFunction } from 'i18next';
import type { PublicMenu } from '../menu-view';

const LOCATION_SEPARATOR = ', ';
const TAGLINE_SEPARATOR = ' · ';

// "Managua, Nicaragua"; only the part the restaurant has, or '' with neither
export const formatMenuLocation = (menu: Pick<PublicMenu, 'city' | 'country'>): string =>
  [menu.city, menu.country].filter((part): part is string => Boolean(part)).join(LOCATION_SEPARATOR);

// Retro's line under the name: "Sabor de siempre · Managua" (the country when the city is missing)
export const buildRetroTagline = (menu: Pick<PublicMenu, 'city' | 'country'>, t: TFunction): string => {
  const tagline = t('templates.retro.tagline');
  const place = menu.city ?? menu.country;
  return place ? `${tagline}${TAGLINE_SEPARATOR}${place}` : tagline;
};

// Mosaico's category block: "1 plato", "4 platos" (the plural forms come from the language's own rules)
export const formatDishCount = (count: number, t: TFunction): string => t('templates.mosaico.dishCount', { count });

// Feed's corner mark on a post with several photos: the feed shows the first one ("1/3")
export const formatPhotoCounter = (photoCount: number): string => `1/${photoCount}`;
