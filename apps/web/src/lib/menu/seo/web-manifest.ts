import { buildMenuPath } from './menu-urls';
import { truncateText, normalizeWhitespace } from './menu-metadata';
import {
  FALLBACK_ICON,
  MANIFEST_BACKGROUND_COLOR,
  MANIFEST_DISPLAY,
  MAX_SHORT_NAME_LENGTH,
  SITE_LANGUAGE,
  TITLE_SEPARATOR,
} from './seo-constants';

// The web app manifest of one menu: "add to home screen" opens that restaurant's menu, in its colors and with its logo

export type ManifestIcon = { src: string; sizes: string; type: string; purpose?: string };

export type WebManifest = {
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
};

type ManifestInput = {
  menuName: string;
  menuSlug: string;
  description: string;
  // Validated #RRGGBB
  brandColor: string;
  // Icons cut from the logo; empty without a logo (the site icon is used)
  icons: ManifestIcon[];
};

export const buildWebManifest = ({ menuName, menuSlug, description, brandColor, icons }: ManifestInput): WebManifest => {
  const name = normalizeWhitespace(menuName);
  const menuPath = buildMenuPath(menuSlug);
  return {
    name: `${name}${TITLE_SEPARATOR}Menú`,
    short_name: truncateText(name, MAX_SHORT_NAME_LENGTH),
    description,
    lang: SITE_LANGUAGE,
    start_url: menuPath,
    scope: menuPath,
    display: MANIFEST_DISPLAY,
    theme_color: brandColor,
    background_color: MANIFEST_BACKGROUND_COLOR,
    icons: icons.length > 0 ? icons : [{ ...FALLBACK_ICON }],
  };
};
