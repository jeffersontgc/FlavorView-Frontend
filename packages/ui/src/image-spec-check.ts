import { evaluateImageDimensions } from '@flavorview/utils/restaurant-image-check';
import type { RestaurantImageKind } from '@flavorview/utils/restaurant-image-specs';
import { isHttpsUrl } from '@flavorview/utils/schemas/model-url';

// Typing a URL updates the check once the owner pauses, not on every key
const INPUT_SETTLE_MS = 400;

const debounce = (callback: () => void): (() => void) => {
  let timer: number | undefined;
  return () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(callback, INPUT_SETTLE_MS);
  };
};

const initImageSpecCheck = (root: HTMLElement): void => {
  const input = root.dataset.imageSpec ? document.getElementById(root.dataset.imageSpec) : null;
  const kind = root.dataset.kind as RestaurantImageKind | undefined;
  const status = root.querySelector<HTMLElement>('[data-image-check]');
  const message = root.querySelector<HTMLElement>('[data-image-check-message]');
  const okIcon = root.querySelector<HTMLElement>('[data-image-check-ok]');
  const warningIcon = root.querySelector<HTMLElement>('[data-image-check-warning]');
  const previewImage = root.querySelector<HTMLImageElement>('img[data-image-spec-preview]');
  const previewPlaceholder = root.querySelector<HTMLElement>('[data-image-spec-placeholder]');
  if (!(input instanceof HTMLInputElement) || !kind || !status || !message || !okIcon || !warningIcon) return;

  // The legend describes the field to assistive tech too
  const legendId = root.dataset.legendId ?? root.querySelector('[data-image-legend]')?.id;
  if (legendId) input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), legendId].filter(Boolean).join(' '));

  let latestUrl = '';

  const hideStatus = (): void => {
    status.hidden = true;
  };

  const showPreview = (url: string | undefined): void => {
    if (!previewImage || !previewPlaceholder) return;
    if (url && previewImage.getAttribute('src') !== url) previewImage.src = url;
    previewImage.hidden = !url;
    previewPlaceholder.hidden = Boolean(url);
  };

  const render = (): void => {
    const url = input.value.trim();
    latestUrl = url;
    if (!isHttpsUrl(url)) {
      showPreview(undefined);
      return hideStatus();
    }
    showPreview(url);
    const probe = new Image();
    probe.addEventListener('load', () => {
      // A slower answer for a link the owner already replaced is ignored
      if (latestUrl !== url) return;
      const result = evaluateImageDimensions(kind, probe.naturalWidth, probe.naturalHeight);
      if (!result) return hideStatus();
      message.textContent = result.message;
      okIcon.hidden = result.level !== 'ok';
      warningIcon.hidden = result.level !== 'warning';
      status.dataset.level = result.level;
      status.hidden = false;
    });
    probe.addEventListener('error', () => {
      if (latestUrl !== url) return;
      showPreview(undefined);
      hideStatus();
    });
    probe.src = url;
  };

  input.addEventListener('input', debounce(render));
  input.addEventListener('change', render);
  render();
};

export const initImageSpecChecks = (): void => {
  document.querySelectorAll<HTMLElement>('[data-image-spec]').forEach(initImageSpecCheck);
};
