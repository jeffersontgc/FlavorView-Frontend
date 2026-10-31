import type { ModelViewerElement } from '@google/model-viewer';
import { canViewInAr, detectArPlatform } from '../menu-view';
import { prefersReducedMotion } from './motion';

// The dish's 3D viewer. <model-viewer> is heavy: it is downloaded only when a dish with a model opens, never with the
// page. Its poster is the dish photo, so the photo shows until the model is ready (and stays if it fails).
const MODEL_VIEWER_TAG = 'model-viewer';
const VIEWER_SELECTOR = `${MODEL_VIEWER_TAG}[data-dish-viewer]`;
const MEDIA_SELECTOR = '[data-dish-media]';
const AR_BUTTON_SELECTOR = 'button[data-ar-button]';
const AUTO_ROTATE_ATTRIBUTE = 'auto-rotate';
const VIEWER_STATE_ATTRIBUTE = 'data-viewer-state';
const FAILED_STATE = 'failed';

let modelViewerLoad: Promise<unknown> | undefined;

const loadModelViewer = (): Promise<unknown> => {
  modelViewerLoad ??= import('@google/model-viewer').catch((error: unknown) => {
    // A failed download is retried the next time a dish with a model opens
    modelViewerLoad = undefined;
    throw error;
  });
  return modelViewerLoad;
};

// "Ver en mi mesa" only where the phone can really open AR for this model (Quick Look needs the .usdz)
const canShowArButton = (viewer: ModelViewerElement): boolean =>
  viewer.canActivateAR &&
  canViewInAr(
    { modelGlbUrl: viewer.getAttribute('src'), modelUsdzUrl: viewer.getAttribute('ios-src') },
    detectArPlatform(navigator.userAgent, navigator.maxTouchPoints),
  );

// WebKit never upgrades a <model-viewer> imported from the sheet <template> before the library defined the element
// (neither customElements.upgrade nor a cloneNode copy helps), so it would stay a plain box showing its poster.
// An element created by the document once the definition exists is a real viewer: it takes over the attributes and
// the poster.
const ensureUpgraded = (viewer: HTMLElement): ModelViewerElement => {
  const ModelViewer = customElements.get(MODEL_VIEWER_TAG);
  // isPrototypeOf, not instanceof: the generic constructor type would narrow `viewer` to never below
  if (!ModelViewer || ModelViewer.prototype.isPrototypeOf(viewer)) return viewer as ModelViewerElement;
  const upgraded = document.createElement(MODEL_VIEWER_TAG) as ModelViewerElement;
  Array.from(viewer.attributes).forEach(({ name, value }) => upgraded.setAttribute(name, value));
  upgraded.append(...Array.from(viewer.childNodes));
  viewer.replaceWith(upgraded);
  return upgraded;
};

export const startDishViewer = (scope: ParentNode): void => {
  const placedViewer = scope.querySelector<HTMLElement>(VIEWER_SELECTOR);
  if (!placedViewer) return;
  const media = placedViewer.closest<HTMLElement>(MEDIA_SELECTOR);
  const arButton = media?.querySelector<HTMLButtonElement>(AR_BUTTON_SELECTOR);
  const markFailed = (): void => media?.setAttribute(VIEWER_STATE_ATTRIBUTE, FAILED_STATE);

  placedViewer.toggleAttribute(AUTO_ROTATE_ATTRIBUTE, !prefersReducedMotion());

  const wireViewer = (viewer: ModelViewerElement): void => {
    const revealArButton = (): void => {
      if (arButton) arButton.hidden = !canShowArButton(viewer);
    };
    if (viewer.loaded) revealArButton();
    else viewer.addEventListener('load', revealArButton, { once: true });
    viewer.addEventListener('error', markFailed, { once: true });
    arButton?.addEventListener('click', () => {
      viewer.activateAR().catch((error: unknown) => console.error('AR could not start', error));
    });
  };

  loadModelViewer()
    .then(() => {
      // The sheet may have closed (or shown another dish) while the library downloaded
      if (placedViewer.isConnected) wireViewer(ensureUpgraded(placedViewer));
    })
    .catch((error: unknown) => {
      // Offline or blocked: the dish photo stays as a still image
      console.error('The 3D viewer could not load', error);
      markFailed();
    });
};
