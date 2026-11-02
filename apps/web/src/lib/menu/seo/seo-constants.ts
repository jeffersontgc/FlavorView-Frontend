// Search and link-preview settings of the public menu (titles, descriptions, Open Graph, JSON-LD, sitemap, robots)

export const SITE_NAME = 'FlavorView';
export const SITE_LANGUAGE = 'es';
export const OPEN_GRAPH_LOCALE = 'es_NI';
// 'website' rather than 'restaurant.restaurant': every preview client reads it, while the restaurant type expects
// contact properties Facebook validates and nobody else uses
export const OPEN_GRAPH_TYPE = 'website';
export const TWITTER_CARD = 'summary_large_image';
// A page without a share image (status pages)
export const TWITTER_TEXT_CARD = 'summary';
// og:image:secure_url only names https images
export const SECURE_URL_PREFIX = 'https:';

// Search results show about 60 characters of a title and 155-160 of a description
export const MAX_TITLE_LENGTH = 60;
export const MIN_DESCRIPTION_LENGTH = 140;
export const MAX_DESCRIPTION_LENGTH = 160;
export const ELLIPSIS = '…';

// "Menú de La Casona en Granada · Precios y fotos", shortened from the end when it does not fit
export const MENU_TITLE_PREFIX = 'Menú de ';
export const PLACE_PREFIX = ' en ';
export const MENU_TITLE_SUFFIX = ' · Precios y fotos';
export const TITLE_SEPARATOR = ' · ';
// Pages without a menu (not found, unavailable, error)
export const FALLBACK_PAGE_TITLE = `Menú${TITLE_SEPARATOR}${SITE_NAME}`;
export const FALLBACK_PAGE_DESCRIPTION = 'Menú digital de restaurante.';

// Description parts: a few categories and dishes of the menu, the lowest price and the 3D mention
export const MAX_DESCRIPTION_CATEGORIES = 3;
export const MAX_DESCRIPTION_DISHES = 3;
export const LIST_CONJUNCTION = ' y ';
export const LIST_SEPARATOR = ', ';
export const MORE_DISHES_SUFFIX = ' y más';
export const LOWEST_PRICE_PREFIX = ' desde ';
export const VIEW_IN_3D_SENTENCE = 'Míralo en 3D.';
export const DISH_VIEW_IN_3D_SENTENCE = 'Míralo en 3D sobre tu mesa.';
// Added in order while a description is shorter than MIN_DESCRIPTION_LENGTH
const ALWAYS_UP_TO_DATE_SENTENCE = 'Menú digital siempre actualizado, sin descargar nada.';
// Longest first; the short ones close the gap when a long one no longer fits
export const MENU_DESCRIPTION_FILLERS = [
  'Precios y fotos de cada plato.',
  ALWAYS_UP_TO_DATE_SENTENCE,
  'Escanea, elige y disfruta.',
  'Fotos y precios al día.',
] as const;
export const DISH_DESCRIPTION_FILLERS = [
  'Mira la foto, el precio y el resto del menú.',
  ALWAYS_UP_TO_DATE_SENTENCE,
  'Mira el resto del menú.',
] as const;
export const PRICE_RANGE_SEPARATOR = ' – ';

// robots meta: menus are indexable with large image previews; status pages and preview deployments are not
export const INDEXABLE_ROBOTS = 'index, follow, max-image-preview:large';
export const NOINDEX_ROBOTS = 'noindex';
// A `?lang` variant: out of the index, links still followed
export const LANGUAGE_VARIANT_ROBOTS = 'noindex, follow';
export const PREVIEW_ROBOTS = 'noindex, nofollow';

// Share images (og/menu endpoints): 1.91:1, the size every preview client takes
export const SHARE_IMAGE_WIDTH = 1200;
export const SHARE_IMAGE_HEIGHT = 630;
export const SHARE_IMAGE_TYPE = 'image/jpeg';
export const SHARE_IMAGE_EXTENSION = '.jpg';
export const SHARE_IMAGE_ROUTE_PREFIX = '/og/menu';
// Bumped when the card design changes, so every cached card is fetched again
export const SHARE_IMAGE_DESIGN_VERSION = '1';
export const SHARE_IMAGE_VERSION_PARAM = 'v';
export const VERSION_RADIX = 36;

// JSON-LD
export const SCHEMA_CONTEXT = 'https://schema.org';
export const IN_STOCK = 'https://schema.org/InStock';
export const GLB_MEDIA_TYPE = 'model/gltf-binary';
export const USDZ_MEDIA_TYPE = 'model/vnd.usdz+zip';
// Spellings of Nicaragua a restaurant may have typed as its country: the address then carries the ISO code
export const NICARAGUA_COUNTRY_CODE = 'NI';
export const NICARAGUA_NAMES = new Set(['nicaragua', 'ni', 'nic']);
export const MENU_BREADCRUMB_NAME = 'Menú';

// Web app manifest of a menu, its icons cut from the logo through the image endpoint
export const MANIFEST_FILE_NAME = 'manifest.webmanifest';
export const MANIFEST_CONTENT_TYPE = 'application/manifest+json; charset=utf-8';
export const MANIFEST_BACKGROUND_COLOR = '#FBF8F3';
export const MANIFEST_DISPLAY = 'standalone';
export const MANIFEST_ICON_SIZES = [192, 512] as const;
// Home screen names longer than this are cut by the launchers
export const MAX_SHORT_NAME_LENGTH = 12;
export const APPLE_TOUCH_ICON_SIZE = 180;
export const FALLBACK_ICON = { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' } as const;

// Sitemap and robots.txt
export const SITEMAP_PATH = '/sitemap.xml';
export const XML_CONTENT_TYPE = 'application/xml; charset=utf-8';
export const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
// Crawlers read these at most a few times a day; the API caches the list for 5 minutes as well
export const SITEMAP_CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';
export const ROBOTS_CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';
// Paths no search engine should crawl: the image resizer, the share images and anything API-like (never /_astro/:
// Google needs the CSS and scripts to render the page)
export const IMAGE_RESIZER_PATH = '/_image';
export const DISALLOWED_PATHS = [IMAGE_RESIZER_PATH, '/og/', '/api/', '/graphql'] as const;
// Link-preview crawlers must still read the share images (X skips an image robots.txt blocks); iMessage presents
// itself as facebookexternalhit and Twitterbot
export const LINK_PREVIEW_CRAWLERS = [
  'facebookexternalhit',
  'Facebot',
  'Twitterbot',
  'WhatsApp',
  'TelegramBot',
  'Slackbot',
  'Slackbot-LinkExpanding',
  'LinkedInBot',
  'Discordbot',
] as const;
