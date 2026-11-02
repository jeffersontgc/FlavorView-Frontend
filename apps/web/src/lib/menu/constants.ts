// Accent of a restaurant that has no brand color (A · Carta terracotta)
export const DEFAULT_BRAND_COLOR = '#B4441F';
// Text color on a brand-colored surface when white would not reach AA contrast (the palette ink)
export const DARK_BRAND_INK = '#1F1A16';
export const LIGHT_BRAND_INK = '#FFFFFF';
export const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
// WCAG AA for normal text
export const MIN_TEXT_CONTRAST = 4.5;

export const MENU_ROUTE_PREFIX = '/menu';
export const SHARED_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=300';
// Pages whose language came from a cookie (or set it): never in a shared cache
export const PRIVATE_CACHE_CONTROL = 'private, max-age=60';
// What the language of a menu page depends on
export const LOCALE_VARY = 'Accept-Language, Cookie';
export const NO_STORE_CACHE_CONTROL = 'no-store';

export const NOT_FOUND_STATUS = 404;
export const SERVICE_UNAVAILABLE_STATUS = 503;

export const CURRENCY_SYMBOLS = { NIO: 'C$', USD: 'US$' } as const;
export const MONEY_LOCALE = 'es-NI';

// `extensions.code` of the publicMenu errors (web-be MENU_ERROR_CODES)
export const MENU_NOT_FOUND_CODE = 'NOT_FOUND';
export const MENU_UNAVAILABLE_CODE = 'MENU_UNAVAILABLE';

// Client storage: the splash shows once per session and restaurant; the currency choice is remembered per restaurant
export const SPLASH_STORAGE_PREFIX = 'fv-splash:';
export const CURRENCY_STORAGE_PREFIX = 'fv-currency:';

// Splash timing (ms): long enough to see the brand without a flicker, never a long wait on a slow network.
// The minimum counts from the splash's first paint, the cap from the start of the navigation
export const SPLASH_MIN_DURATION_MS = 600;
export const SPLASH_MAX_DURATION_MS = 2500;
export const SPLASH_FADE_DURATION_MS = 250;
// A first paint after this could not show the splash for the minimum before the cap: the splash is skipped instead
export const SPLASH_LATEST_PAINT_MS = SPLASH_MAX_DURATION_MS - SPLASH_FADE_DURATION_MS - SPLASH_MIN_DURATION_MS;
// Performance mark set by splash-paint.js on the splash's first frame
export const SPLASH_PAINT_MARK = 'fv-splash-painted';
export const SPLASH_SCREEN_SELECTOR = '[data-splash-screen]';
// Shared by the client scripts that animate (splash, tabs, sheet, viewer)
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// Query parameter of the dish sheet (`?plato=<slug>`), shareable and rendered open by the server (Task 4)
export const DISH_QUERY_PARAM = 'plato';

// Menu images, resized by the image endpoint (lib/menu/images). `width`/`height`: the declared size, so nothing
// moves while they load (and the crop's aspect ratio); `widths`: the srcset candidates; `sizes`: the rendered width
// (the page and the sheet are at most 576 px wide, the sheet photo has a 14 px margin on each side)
export const MENU_IMAGE_PRESETS = {
  thumbnail: { width: 92, height: 92, widths: [96, 192, 288], sizes: '92px', fit: 'cover' },
  // 4:3 thumbnail of a card row (Impacto)
  thumbnailWide: { width: 104, height: 78, widths: [104, 208, 312], sizes: '104px', fit: 'cover' },
  // Cover strip (39:17, the Clásica cover) and the full 16:9 cover of the other templates: edge to edge, 576 px at most
  coverBand: { width: 860, height: 440, widths: [400, 640, 828, 1080, 1280], sizes: '(min-width: 576px) 576px, 100vw', fit: 'cover' },
  coverFull: { width: 860, height: 484, widths: [400, 640, 828, 1080, 1280], sizes: '(min-width: 576px) 576px, 100vw', fit: 'cover' },
  // 4:3 dish photo across the page (large cards), in a two-column card, and the 1:1 center crop of the small tiles
  dishWide: { width: 560, height: 420, widths: [360, 560, 840, 1120], sizes: '(min-width: 576px) 560px, calc(100vw - 16px)', fit: 'cover' },
  dishCard: { width: 320, height: 240, widths: [200, 320, 480, 640], sizes: '(min-width: 576px) 320px, 50vw', fit: 'cover' },
  dishSquare: { width: 200, height: 200, widths: [200, 400, 600], sizes: '200px', fit: 'cover' },
  sheetPhoto: {
    width: 724,
    height: 543,
    widths: [360, 540, 724, 1080],
    sizes: '(min-width: 576px) 528px, calc(100vw - 48px)',
    // Never cropped: the variant keeps the photo's own shape (sharp "inside"), and the sheet chooses how to show it
    // (dish-gallery.ts: a near-4:3 photo fills its card, a bottle or a square product shot is shown whole)
    fit: 'contain',
  },
  logo: { width: 68, height: 68, widths: [68, 136, 204], sizes: '68px', fit: 'cover' },
  splashLogo: { width: 104, height: 104, widths: [104, 208, 312], sizes: '104px', fit: 'cover' },
} as const satisfies Record<string, { width: number; height: number; widths: readonly number[]; sizes: string; fit: 'cover' | 'contain' }>;
export type MenuImagePresetName = keyof typeof MENU_IMAGE_PRESETS;
// Modern formats offered for every menu image, best first; the last one is the <img> itself
export const MENU_IMAGE_FORMATS = ['avif', 'webp'] as const;

// Image endpoint: limits of the download of an owner's image, and how long the results are kept
export const MAX_SOURCE_IMAGE_BYTES = 15 * 1024 * 1024;
export const SOURCE_IMAGE_TIMEOUT_MS = 10_000;
export const MAX_SOURCE_IMAGE_REDIRECTS = 3;
// Resizes at once: Node's libuv pool has 4 threads by default, and the static files need the rest
export const MAX_CONCURRENT_IMAGE_TRANSFORMS = 2;
export const SOURCE_IMAGE_CACHE_BYTES = 96 * 1024 * 1024;
export const SOURCE_IMAGE_CACHE_TTL_MS = 10 * 60 * 1000;
export const RESIZED_IMAGE_CACHE_BYTES = 64 * 1024 * 1024;
export const RESIZED_IMAGE_CACHE_TTL_MS = 60 * 60 * 1000;
export const RESIZED_IMAGE_CACHE_CONTROL = 'public, max-age=86400, stale-while-revalidate=604800';
// The fallback (a redirect to the original image) is retried soon: the failure may be temporary
export const IMAGE_FALLBACK_CACHE_CONTROL = 'public, max-age=300';

// Share of the brand color in the soft tint behind the 3D mark (mirrors --color-brand-soft)
export const BRAND_SOFT_MIX = 0.12;

// Order of the cover switch options, as in the design (C$ then US$)
export const CURRENCY_SWITCH_ORDER = ['NIO', 'USD'] as const;

// Dish sheet: the dialog is labelled by the dish name
export const DISH_SHEET_TITLE_ID = 'fv-dish-sheet-title';

// The "≈" line under a price, and the prefix of an option's extra cost ("+ C$ 40")
export const APPROXIMATE_PREFIX = '≈ ';
export const EXTRA_COST_PREFIX = '+ ';

// User agents for the AR decision (iPadOS reports a Mac user agent, told apart by its touch points)
export const IOS_USER_AGENT_PATTERN = /iPhone|iPad|iPod/;
export const MAC_USER_AGENT_PATTERN = /Macintosh/;
export const ANDROID_USER_AGENT_PATTERN = /Android/;

// Ids of the category sections (and their tab anchors): cat-<slug>
export const SECTION_ID_PREFIX = 'cat-';

// Dish views: the same-origin endpoint the menu reports to, and the per-tab anonymous visit id it sends with each view
export const DISH_VIEW_ENDPOINT = '/api/dish-view';
export const DISH_VIEW_SESSION_STORAGE_KEY = 'fv_session';
export const MAX_DISH_VIEW_BODY_LENGTH = 1024;
export const MAX_MENU_SLUG_LENGTH = 120;
