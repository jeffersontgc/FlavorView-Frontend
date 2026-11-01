import { chooseDishPhotoFit, getSlideIndexAt, getSlideIndexForKey, isGalleryKey } from '../dish-gallery';
import { prefersReducedMotion } from './motion';

// The dish sheet slider: native scroll-snap does the swiping; this adds the dots, the arrows and the keyboard.
// On the 3D slide horizontal drags turn the model (its touch-action is pan-y), so the dots and arrows change slides
const GALLERY_SELECTOR = '[data-dish-gallery]';
const CURRENT_ATTRIBUTE = 'aria-current';
const PHOTO_SELECTOR = '[data-photo-slide] img';
const FIT_ATTRIBUTE = 'data-fit';

type GalleryParts = {
  track: HTMLElement;
  slides: HTMLElement[];
  dots: HTMLButtonElement[];
  previous: HTMLButtonElement | null;
  next: HTMLButtonElement | null;
};

const findParts = (gallery: HTMLElement): GalleryParts | undefined => {
  const track = gallery.querySelector<HTMLElement>('[data-gallery-track]');
  if (!track) return undefined;
  return {
    track,
    slides: [...track.querySelectorAll<HTMLElement>('[data-gallery-slide]')],
    dots: [...gallery.querySelectorAll<HTMLButtonElement>('button[data-gallery-dot]')],
    previous: gallery.querySelector<HTMLButtonElement>('button[data-gallery-prev]'),
    next: gallery.querySelector<HTMLButtonElement>('button[data-gallery-next]'),
  };
};

const startGallery = ({ track, slides, dots, previous, next }: GalleryParts): void => {
  let currentIndex = 0;
  let frame = 0;

  const showCurrent = (index: number): void => {
    currentIndex = index;
    dots.forEach((dot, dotIndex) => {
      if (dotIndex === index) dot.setAttribute(CURRENT_ATTRIBUTE, 'true');
      else dot.removeAttribute(CURRENT_ATTRIBUTE);
    });
    if (previous) previous.disabled = index === 0;
    if (next) next.disabled = index === slides.length - 1;
  };

  const goTo = (index: number): void => {
    const target = slides[index];
    if (!target) return;
    track.scrollTo({ left: target.offsetLeft, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
    showCurrent(index);
  };

  // One read per frame while the strip scrolls (swipe, keys or a smooth scroll in progress)
  const handleScroll = (): void => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      showCurrent(getSlideIndexAt(track.scrollLeft, track.clientWidth, slides.length));
    });
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    if (event.target !== track || !isGalleryKey(event.key)) return;
    event.preventDefault();
    goTo(getSlideIndexForKey(event.key, currentIndex, slides.length));
  };

  track.addEventListener('scroll', handleScroll, { passive: true });
  track.addEventListener('keydown', handleKeydown);
  dots.forEach((dot, index) => dot.addEventListener('click', () => goTo(index)));
  previous?.addEventListener('click', () => goTo(currentIndex - 1));
  next?.addEventListener('click', () => goTo(currentIndex + 1));
  showCurrent(getSlideIndexAt(track.scrollLeft, track.clientWidth, slides.length));
};

// The photo's own shape (the sheet variant is never cropped) decides: fill the card, or show it whole on white.
// Until it loads, and without JavaScript, it is shown whole: nothing is ever cut by mistake
const fitPhoto = (image: HTMLImageElement): void => {
  image.setAttribute(FIT_ATTRIBUTE, chooseDishPhotoFit(image.naturalWidth, image.naturalHeight));
};

const fitDishPhotos = (scope: ParentNode): void => {
  scope.querySelectorAll<HTMLImageElement>(PHOTO_SELECTOR).forEach((image) => {
    if (image.complete && image.naturalWidth > 0) fitPhoto(image);
    else image.addEventListener('load', () => fitPhoto(image), { once: true });
  });
};

// The sheet content is replaced on every open: listeners die with the old nodes, nothing to clean up
export const startDishGallery = (scope: ParentNode): void => {
  fitDishPhotos(scope);
  const gallery = scope.querySelector<HTMLElement>(GALLERY_SELECTOR);
  const parts = gallery ? findParts(gallery) : undefined;
  if (parts && parts.slides.length > 1) startGallery(parts);
};
