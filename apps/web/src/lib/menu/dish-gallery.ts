import type { TFunction } from 'i18next';
import type { MenuDish } from './menu-view';

// The dish sheet media as slides: the 3D viewer first (when the dish has a model), then the photos, main first
export type DishGallerySlide = { kind: 'model' } | { kind: 'photo'; url: string };

export type GalleryKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

const GALLERY_KEYS: readonly string[] = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];

// The API sends imageUrls main first; a dish read before the gallery existed has only imageUrl
export const getDishPhotoUrls = (dish: Pick<MenuDish, 'imageUrl' | 'imageUrls'>): string[] => {
  const photoUrls = dish.imageUrls;
  if (photoUrls.length > 0) return photoUrls;
  return dish.imageUrl ? [dish.imageUrl] : [];
};

export const buildDishGallerySlides = (
  dish: Pick<MenuDish, 'imageUrl' | 'imageUrls'>,
  hasModel: boolean,
): DishGallerySlide[] => [
  ...(hasModel ? [{ kind: 'model' } as const] : []),
  ...getDishPhotoUrls(dish).map((url) => ({ kind: 'photo', url }) as const),
];

// "Foto 2 de 5" (positions count every slide, the viewer included)
export const buildSlideLabel = (slide: DishGallerySlide, position: number, total: number, t: TFunction): string =>
  t(slide.kind === 'model' ? 'dishSheet.modelSlide' : 'dishSheet.photoSlide', { position, total });

export const clampSlideIndex = (index: number, slideCount: number): number =>
  Math.min(Math.max(index, 0), Math.max(slideCount - 1, 0));

// The slide whose center is closest to the track's scroll position
export const getSlideIndexAt = (scrollLeft: number, slideWidth: number, slideCount: number): number =>
  slideWidth > 0 ? clampSlideIndex(Math.round(scrollLeft / slideWidth), slideCount) : 0;

export const isGalleryKey = (key: string): key is GalleryKey => GALLERY_KEYS.includes(key);

// Keyboard on the focused track: arrows step one slide (no wrap), Home and End jump to the ends
export const getSlideIndexForKey = (key: GalleryKey, currentIndex: number, slideCount: number): number => {
  if (key === 'Home') return 0;
  if (key === 'End') return clampSlideIndex(slideCount - 1, slideCount);
  return clampSlideIndex(currentIndex + (key === 'ArrowRight' ? 1 : -1), slideCount);
};

export type DishPhotoFit = 'cover' | 'contain';

// Width / height range that fills the 4:3 card: from a little taller than 4:3 up to 16:9 (a phone's landscape photo,
// which loses its sides). Squares, portraits (a bottle) and panoramas are shown whole on the white card instead
const COVER_MIN_ASPECT_RATIO = 1.15;
const COVER_MAX_ASPECT_RATIO = 1.8;

export const chooseDishPhotoFit = (width: number, height: number): DishPhotoFit => {
  if (!(width > 0) || !(height > 0)) return 'contain';
  const aspectRatio = width / height;
  return aspectRatio >= COVER_MIN_ASPECT_RATIO && aspectRatio <= COVER_MAX_ASPECT_RATIO ? 'cover' : 'contain';
};
