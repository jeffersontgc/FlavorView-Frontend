import type { Font } from 'satori';
import { DEFAULT_BRAND_COLOR, NOT_FOUND_STATUS, NO_STORE_CACHE_CONTROL } from '../constants';
import { createByteCache } from '../images/image-cache';
import { createTaskLimiter } from '../images/task-limiter';
import type { PublicMenuResult } from '../load-public-menu';
import {
  findDishBySlug,
  formatMenuMoney,
  getBrandInk,
  getBrandTextColor,
  getInitials,
  getMenuPlace,
  getVisibleSections,
  hasViewerModel,
  resolveBrandColor,
  type MenuDish,
  type PublicMenu,
} from '../menu-view';
import { normalizeWhitespace } from '../seo/menu-metadata';
import { buildShareImageVersion } from '../seo/menu-urls';
import { SHARE_IMAGE_TYPE } from '../seo/seo-constants';
import type { ShareCardData } from './share-card';
import {
  COVER_PHOTO_SIZE,
  DISH_PHOTO_SIZE,
  FALLBACK_CARD_CACHE_CONTROL,
  LOGO_PHOTO_SIZE,
  MAX_CONCURRENT_CARD_RENDERS,
  RENDERED_CARD_CACHE_BYTES,
  RENDERED_CARD_CACHE_TTL_MS,
  SHARE_CARD_CACHE_CONTROL,
} from './share-card-constants';
import type { PhotoFormat, PhotoSize } from './share-card-photos';

// The og:image endpoints (/og/menu/<slug>.jpg and /og/menu/<slug>/<dish>.jpg): load the menu, draw its card (or the
// dish's), keep it in memory per menu version, and answer a JPEG. It never answers 500: a failed photo becomes the
// brand color, a failed drawing becomes a solid brand card, and an unknown menu is a plain 404.

export type ShareCardDependencies = {
  loadMenu: (menuSlug: string, readClientAddress: () => string) => Promise<PublicMenuResult>;
  preparePhoto: (src: string | null, size: PhotoSize, format: PhotoFormat) => Promise<string | null>;
  getFonts: () => Font[];
  render: (card: ShareCardData, fonts: Font[]) => Promise<Buffer>;
  renderSolid: (brandColor: string) => Promise<Buffer>;
};

// readClientAddress: the crawler's address, forwarded to the API's rate limit
export type ShareCardRequest = { menuSlug: string; dishSlug: string | null; readClientAddress: () => string };

type RenderedCard = { bytes: Buffer };

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const toJpegResponse = (bytes: Buffer, cacheControl: string): Response =>
  new Response(new Uint8Array(bytes), {
    headers: { 'Content-Type': SHARE_IMAGE_TYPE, 'Content-Length': String(bytes.length), 'Cache-Control': cacheControl },
  });

// The dish card when the dish is on the menu; the menu card otherwise (a dish removed since the link was shared)
export const buildShareCardData = async (
  menu: PublicMenu,
  dish: MenuDish | null,
  preparePhoto: ShareCardDependencies['preparePhoto'],
): Promise<ShareCardData> => {
  const brandColor = resolveBrandColor(menu.brandColor);
  const brand = { brandColor, brandInk: getBrandInk(brandColor), place: normalizeWhitespace(getMenuPlace(menu)) };
  if (dish) {
    const [photoDataUrl, logoDataUrl] = await Promise.all([
      preparePhoto(dish.imageUrl, DISH_PHOTO_SIZE, 'jpeg'),
      preparePhoto(menu.logoUrl, LOGO_PHOTO_SIZE, 'png'),
    ]);
    return {
      kind: 'dish',
      ...brand,
      dishName: normalizeWhitespace(dish.name),
      price: formatMenuMoney(dish.price, menu.currency),
      restaurantName: normalizeWhitespace(menu.name),
      initial: getInitials(menu.name),
      dishInitial: getInitials(dish.name),
      brandText: getBrandTextColor(brandColor),
      hasModel: hasViewerModel(dish),
      photoDataUrl,
      logoDataUrl,
    };
  }
  const [coverDataUrl, logoDataUrl] = await Promise.all([
    preparePhoto(menu.coverImageUrl, COVER_PHOTO_SIZE, 'jpeg'),
    preparePhoto(menu.logoUrl, LOGO_PHOTO_SIZE, 'png'),
  ]);
  return { kind: 'menu', ...brand, name: normalizeWhitespace(menu.name), initial: getInitials(menu.name), coverDataUrl, logoDataUrl };
};

export const createShareCardResponder = (dependencies: ShareCardDependencies) => {
  const renderedCards = createByteCache<RenderedCard>({
    maxBytes: RENDERED_CARD_CACHE_BYTES,
    ttlMs: RENDERED_CARD_CACHE_TTL_MS,
    sizeOf: (card) => card.bytes.length,
    shouldKeep: () => true,
  });
  const limitRenders = createTaskLimiter(MAX_CONCURRENT_CARD_RENDERS);

  const drawCard = async (menu: PublicMenu, dish: MenuDish | null): Promise<RenderedCard> => {
    const card = await buildShareCardData(menu, dish, dependencies.preparePhoto);
    try {
      return { bytes: await limitRenders(() => dependencies.render(card, dependencies.getFonts())) };
    } catch (error) {
      console.error(`Share card could not be drawn for ${menu.slug}; a solid brand card is served`, describeError(error));
      return { bytes: await dependencies.renderSolid(card.brandColor) };
    }
  };

  const respondForMenu = async (menu: PublicMenu, dishSlug: string | null): Promise<Response> => {
    const dish = dishSlug ? findDishBySlug(getVisibleSections(menu), dishSlug) : null;
    const cacheKey = [menu.slug, dish?.slug ?? '', buildShareImageVersion(menu.updatedAt)].join('|');
    const rendered = await renderedCards.getOrCreate(cacheKey, () => drawCard(menu, dish));
    return toJpegResponse(rendered.bytes, SHARE_CARD_CACHE_CONTROL);
  };

  const respondWithFallback = async (): Promise<Response> => {
    try {
      return toJpegResponse(await dependencies.renderSolid(DEFAULT_BRAND_COLOR), FALLBACK_CARD_CACHE_CONTROL);
    } catch (error) {
      console.error('Fallback share card failed', describeError(error));
      return new Response(null, { status: NOT_FOUND_STATUS, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } });
    }
  };

  return async ({ menuSlug, dishSlug, readClientAddress }: ShareCardRequest): Promise<Response> => {
    try {
      const result = await dependencies.loadMenu(menuSlug, readClientAddress);
      if (result.kind === 'notFound' || result.kind === 'unavailable') {
        return new Response(null, { status: NOT_FOUND_STATUS, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } });
      }
      if (result.kind === 'error') return await respondWithFallback();
      return await respondForMenu(result.menu, dishSlug);
    } catch (error) {
      console.error(`Share card request failed for ${menuSlug}`, describeError(error));
      return respondWithFallback();
    }
  };
};
