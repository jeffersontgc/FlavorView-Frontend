// Share cards (og:image) of a menu and of a dish: design tokens, limits and caching

// A · Carta palette (packages/tailwind-config/menu.css)
export const CARD_PAPER = '#FBF8F3';
export const CARD_INK = '#1F1A16';
export const CARD_INK_SOFT = '#5C5249';
export const CARD_WHITE = '#FFFFFF';
export const CARD_FONT_DISPLAY = 'Fraunces';
export const CARD_FONT_TEXT = 'Inter';

export const MENU_CARD_EYEBROW = 'MENÚ DIGITAL';
export const MENU_CARD_ACTION = 'Ver menú';
export const DISH_CARD_ACTION = 'Ver plato';
export const DISH_CARD_3D_BADGE = 'Míralo en 3D';

// Photos are cut to the area they fill, at the card's own pixel size (the card is never shown larger)
export const COVER_PHOTO_SIZE = { width: 1200, height: 630 } as const;
export const DISH_PHOTO_SIZE = { width: 600, height: 630 } as const;
export const LOGO_PHOTO_SIZE = { width: 296, height: 296 } as const;
export const PHOTO_JPEG_QUALITY = 86;

// Output: JPEG, because a photo card as PNG weighs about 1 MB and WhatsApp drops images over ~300 KB
export const CARD_JPEG_QUALITY = 84;
// Preview crawlers give up after a few seconds: a slow photo is dropped for the brand-colored variant
export const CARD_PHOTO_TIMEOUT_MS = 4000;
export const CARD_PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const CARD_PHOTO_MAX_REDIRECTS = 3;
export const CARD_PHOTO_MAX_PIXELS = 60_000_000;

// The URL carries a version (?v=) that changes with the menu, so the card can be cached for long
export const SHARE_CARD_CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';
// A card drawn without the menu (API down, unexpected failure): retried soon
export const FALLBACK_CARD_CACHE_CONTROL = 'public, max-age=60, s-maxage=60';
export const RENDERED_CARD_CACHE_BYTES = 32 * 1024 * 1024;
export const RENDERED_CARD_CACHE_TTL_MS = 60 * 60 * 1000;
// Drawing is CPU work on the request thread: a burst of crawlers waits its turn
export const MAX_CONCURRENT_CARD_RENDERS = 2;
