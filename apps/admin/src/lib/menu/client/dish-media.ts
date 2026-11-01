import { isAllowedModelUrl, isAllowedPhotoUrl, isHttpsUrl, MODEL_URL_PATTERNS } from '@flavorview/utils/schemas/model-url';
import { DISH_PHOTOS_CHANGED_EVENT, readMainPhotoUrl } from './dish-photos';

// Typing a URL updates the preview once the owner pauses, not on every key
const INPUT_SETTLE_MS = 400;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

type ViewerState = 'model' | 'photo' | 'empty';

type ViewerParts = {
  viewer: HTMLElement;
  photo: HTMLImageElement;
  empty: HTMLElement;
  // 3D parts: absent when the restaurant has no 3D, so the library is never loaded
  model?: HTMLElement;
  error?: HTMLElement;
  kindLabel?: HTMLElement;
  formatsLabel?: HTMLElement;
  formatsBadge?: HTMLElement;
};

const VIEWER_KIND_LABELS: Record<ViewerState, string> = { model: 'Vista 3D', photo: 'Foto', empty: 'Sin vista previa' };

const readUrl = (input: HTMLInputElement | null, pattern?: RegExp): string | undefined => {
  const value = input?.value.trim() ?? '';
  return isHttpsUrl(value) && (!pattern || pattern.test(value)) ? value : undefined;
};

// Models may also live in our own storage (http on localhost in development)
const readModelUrl = (input: HTMLInputElement | null, pattern: RegExp, filesBaseUrl: string | undefined): string | undefined => {
  const value = input?.value.trim() ?? '';
  return isAllowedModelUrl(value, filesBaseUrl) && pattern.test(value) ? value : undefined;
};

let modelViewerLoad: Promise<unknown> | undefined;

// The 3D library is heavy: it is downloaded only on this page and only when a dish has a model
const loadModelViewer = (): Promise<unknown> => {
  modelViewerLoad ??= import('@google/model-viewer');
  return modelViewerLoad;
};

const debounce = (callback: () => void): (() => void) => {
  let timer: number | undefined;
  return () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(callback, INPUT_SETTLE_MS);
  };
};

const setOptionalAttribute = (element: Element, name: string, value: string | undefined): void => {
  if (value) element.setAttribute(name, value);
  else element.removeAttribute(name);
};

const findViewerParts = (viewer: HTMLElement): ViewerParts | undefined => {
  const photo = viewer.querySelector<HTMLImageElement>('img[data-viewer-photo]');
  const empty = viewer.querySelector<HTMLElement>('[data-viewer-empty]');
  if (!photo || !empty) return undefined;
  return {
    viewer,
    photo,
    empty,
    model: viewer.querySelector<HTMLElement>('[data-viewer-model]') ?? undefined,
    error: viewer.querySelector<HTMLElement>('[data-viewer-error]') ?? undefined,
    kindLabel: viewer.querySelector<HTMLElement>('[data-viewer-kind]') ?? undefined,
    formatsLabel: viewer.querySelector<HTMLElement>('[data-viewer-formats]') ?? undefined,
    formatsBadge: viewer.querySelector<HTMLElement>('[data-viewer-formats-badge]') ?? undefined,
  };
};

const getInput = (id: string | undefined): HTMLInputElement | null => {
  const element = id ? document.getElementById(id) : null;
  return element instanceof HTMLInputElement ? element : null;
};

const initViewer = (parts: ViewerParts): void => {
  const { viewer, model, photo, empty, error, kindLabel, formatsLabel, formatsBadge } = parts;
  const gallery = viewer.dataset.photos ? document.getElementById(viewer.dataset.photos) : null;
  const glbInput = getInput(viewer.dataset.glbInput);
  const usdzInput = getInput(viewer.dataset.usdzInput);
  const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY);

  const applyMotionPreference = () => model?.toggleAttribute('auto-rotate', !reducedMotion.matches);

  const render = () => {
    const mainPhotoUrl = gallery ? readMainPhotoUrl(gallery) : '';
    const imageUrl = isAllowedPhotoUrl(mainPhotoUrl, viewer.dataset.filesUrl) ? mainPhotoUrl : undefined;
    const glbUrl = readModelUrl(glbInput, MODEL_URL_PATTERNS.GLB, viewer.dataset.filesUrl);
    const usdzUrl = readModelUrl(usdzInput, MODEL_URL_PATTERNS.USDZ, viewer.dataset.filesUrl);
    const state: ViewerState = glbUrl ? 'model' : imageUrl ? 'photo' : 'empty';

    if (glbUrl) {
      void loadModelViewer();
      if (model && error && model.getAttribute('src') !== glbUrl) error.hidden = true;
      if (model) {
        setOptionalAttribute(model, 'src', glbUrl);
        setOptionalAttribute(model, 'ios-src', usdzUrl);
        setOptionalAttribute(model, 'poster', imageUrl);
      }
    }
    if (imageUrl && photo.getAttribute('src') !== imageUrl) photo.src = imageUrl;
    if (model) model.hidden = state !== 'model';
    photo.hidden = state !== 'photo';
    empty.hidden = state !== 'empty';
    if (error && state !== 'model') error.hidden = true;
    viewer.dataset.state = state;
    if (kindLabel) kindLabel.textContent = VIEWER_KIND_LABELS[state];
    if (formatsLabel) formatsLabel.textContent = [glbUrl && '.glb', usdzUrl && '.usdz'].filter(Boolean).join(' · ');
    if (formatsBadge) formatsBadge.hidden = !glbUrl;
  };

  // A model that cannot be read (bad link, blocked by its server) says so instead of spinning forever
  model?.addEventListener('error', () => {
    if (error) error.hidden = false;
  });
  // A photo link that does not load falls back to the invitation to add one
  photo.addEventListener('error', () => {
    if (viewer.dataset.state !== 'photo') return;
    photo.hidden = true;
    empty.hidden = false;
  });

  const renderLater = debounce(render);
  // The gallery: typing a URL, choosing the main photo, reordering or removing a row
  gallery?.addEventListener('input', renderLater);
  gallery?.addEventListener('change', render);
  gallery?.addEventListener(DISH_PHOTOS_CHANGED_EVENT, render);
  [glbInput, usdzInput].forEach((input) => {
    input?.addEventListener('input', renderLater);
    input?.addEventListener('change', render);
  });
  reducedMotion.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
  render();
};

// The small thumbnail next to the photo URL field
const initImagePreview = (preview: HTMLElement): void => {
  const input = getInput(preview.dataset.imagePreview);
  const image = preview.querySelector('img');
  const placeholder = preview.querySelector<HTMLElement>('[data-preview-placeholder]');
  if (!input || !image || !placeholder) return;

  const showPlaceholder = () => {
    image.hidden = true;
    placeholder.hidden = false;
  };
  const showImage = () => {
    image.hidden = false;
    placeholder.hidden = true;
  };
  // A new link keeps the placeholder until the photo really loads: never the browser's broken-image glyph
  const render = () => {
    const url = readUrl(input);
    if (!url) return showPlaceholder();
    if (image.getAttribute('src') === url && image.complete && image.naturalWidth > 0) return showImage();
    showPlaceholder();
    image.src = url;
  };

  image.addEventListener('error', showPlaceholder);
  image.addEventListener('load', () => {
    if (readUrl(input) === image.getAttribute('src')) showImage();
  });
  input.addEventListener('input', debounce(render));
  input.addEventListener('change', render);
};

export const initDishMedia = (): void => {
  document.querySelectorAll<HTMLElement>('[data-dish-viewer]').forEach((viewer) => {
    const parts = findViewerParts(viewer);
    if (parts) initViewer(parts);
  });
  document.querySelectorAll<HTMLElement>('[data-image-preview]').forEach(initImagePreview);
};
