import { SPLASH_FADE_DURATION_MS, SPLASH_PAINT_MARK } from '../constants';
import { prefersReducedMotion } from './motion';
import { waitForSplashExit } from './splash.helpers';

// The splash leaves once the logo and the cover settled (loaded or failed), never before it was seen for 600 ms
// (from its first paint) nor after 2.5 s (from the start of the navigation). splash-gate.js decides whether it shows
// at all, and splash-paint.js marks its first paint (or skips it when that paint comes too late).
const SPLASH_ATTRIBUTE = 'data-splash';
const SHOWN_STATE = 'on';
const LEAVING_STATE = 'leaving';
const WAITED_IMAGES_SELECTOR = 'img[data-splash-wait]';
// The menu under the splash: out of the Tab order while the splash covers it
const MENU_BACKGROUND_SELECTOR = '[data-sheet-background]';

const waitForImage = (image: HTMLImageElement): Promise<void> =>
  image.complete
    ? Promise.resolve()
    : new Promise((resolve) => {
        image.addEventListener('load', () => resolve(), { once: true });
        image.addEventListener('error', () => resolve(), { once: true });
      });

const waitForNextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

const readPaintMarkTime = (): number | null => performance.getEntriesByName(SPLASH_PAINT_MARK)[0]?.startTime ?? null;

// Navigation time of the splash's first paint. When this script runs before that paint, the next frame is the one:
// splash-paint.js asked for its frame first, so by then it has marked it, or skipped the splash (null)
const waitForSplashPaint = async (root: HTMLElement): Promise<number | null> => {
  const markedAtMs = readPaintMarkTime();
  if (markedAtMs !== null) return markedAtMs;
  await waitForNextFrame();
  if (root.getAttribute(SPLASH_ATTRIBUTE) !== SHOWN_STATE) return null;
  return readPaintMarkTime() ?? performance.now();
};

const setMenuCovered = (isCovered: boolean): void => {
  const background = document.querySelector<HTMLElement>(MENU_BACKGROUND_SELECTOR);
  if (background) background.inert = isCovered;
};

const dismissSplash = (root: HTMLElement): void => {
  root.setAttribute(SPLASH_ATTRIBUTE, LEAVING_STATE);
  setMenuCovered(false);
  const fadeMs = prefersReducedMotion() ? 0 : SPLASH_FADE_DURATION_MS;
  window.setTimeout(() => root.removeAttribute(SPLASH_ATTRIBUTE), fadeMs);
};

export const startSplash = (): void => {
  const root = document.documentElement;
  if (root.getAttribute(SPLASH_ATTRIBUTE) !== SHOWN_STATE) return;

  const images = Array.from(document.querySelectorAll<HTMLImageElement>(WAITED_IMAGES_SELECTOR));
  const imagesSettled = Promise.all(images.map(waitForImage));
  setMenuCovered(true);
  void waitForSplashPaint(root).then((paintedAtMs) => {
    if (paintedAtMs === null) {
      setMenuCovered(false);
      return;
    }
    return waitForSplashExit(imagesSettled, paintedAtMs, performance.now()).then(() => dismissSplash(root));
  });
};
