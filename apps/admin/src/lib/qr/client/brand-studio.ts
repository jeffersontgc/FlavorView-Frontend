import { isBrandColor } from '@flavorview/utils/schemas/brand-color';
import { isHttpsUrl } from '@flavorview/utils/schemas/model-url';
import { LOGO_ERROR_MESSAGE, PICKER_FALLBACK_COLOR } from '../brand-constants';
import { describeBrandContrast } from '../brand-contrast';
import { remountMenuQr } from '../init-menu-qrs';

// Typing changes the preview once the owner pauses, not on every key
const INPUT_SETTLE_MS = 250;

type StudioParts = {
  colorInput: HTMLInputElement;
  picker: HTMLInputElement;
  swatches: HTMLButtonElement[];
  contrast: HTMLElement;
  logoInput: HTMLInputElement;
  logoImage: HTMLImageElement;
  logoPlaceholder: HTMLElement;
  logoError: HTMLElement;
  qr: HTMLElement;
  qrName: HTMLElement | null;
};

const byId = <TElement extends HTMLElement>(id: string | undefined, type: new () => TElement): TElement | null => {
  const element = id ? document.getElementById(id) : null;
  return element instanceof type ? element : null;
};

const findParts = (root: HTMLElement): StudioParts | undefined => {
  const { colorInput, picker, contrast, logoInput, logoError, qr } = root.dataset;
  const parts = {
    colorInput: byId(colorInput, HTMLInputElement),
    picker: byId(picker, HTMLInputElement),
    contrast: byId(contrast, HTMLElement),
    logoInput: byId(logoInput, HTMLInputElement),
    logoError: byId(logoError, HTMLElement),
    qr: byId(qr, HTMLElement),
    logoImage: root.querySelector<HTMLImageElement>('[data-logo-preview] img'),
    logoPlaceholder: root.querySelector<HTMLElement>('[data-logo-placeholder]'),
  };
  if (Object.values(parts).some((part) => part === null)) return undefined;
  return {
    ...(parts as { [Key in keyof typeof parts]: NonNullable<(typeof parts)[Key]> }),
    swatches: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-brand-swatch]')),
    qrName: document.querySelector<HTMLElement>(`#${CSS.escape(parts.qr?.id ?? '')} ~ [data-qr-name]`),
  };
};

const debounce = (callback: () => void): (() => void) => {
  let timer: number | undefined;
  return () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(callback, INPUT_SETTLE_MS);
  };
};

const initBrandStudio = (root: HTMLElement, parts: StudioParts): void => {
  const { colorInput, picker, swatches, contrast, logoInput, logoImage, logoPlaceholder, logoError, qr, qrName } = parts;
  const invalidUrlMessage = logoInput.dataset.invalidMessage ?? LOGO_ERROR_MESSAGE;

  const redrawQr = (): void => remountMenuQr(qr);
  const redrawQrLater = debounce(redrawQr);

  const renderColor = (isLive: boolean): void => {
    const typedColor = colorInput.value.trim();
    const { kind, message } = describeBrandContrast(typedColor);
    contrast.textContent = message;
    contrast.dataset.kind = kind;
    colorInput.setAttribute('aria-invalid', String(kind === 'invalid'));
    swatches.forEach((swatch) =>
      swatch.setAttribute('aria-pressed', String(swatch.dataset.color?.toLowerCase() === typedColor.toLowerCase())),
    );
    if (kind === 'invalid') return;
    picker.value = isBrandColor(typedColor) ? typedColor.toLowerCase() : PICKER_FALLBACK_COLOR.toLowerCase();
    // The name keeps the token color when there is no brand color
    if (qrName) qrName.style.color = typedColor;
    qr.dataset.brandColor = typedColor;
    if (isLive) redrawQrLater();
  };

  const setQrLogo = (url: string): void => {
    if ((qr.dataset.logoUrl ?? '') === url) return;
    qr.dataset.logoUrl = url;
    redrawQr();
  };

  const showLogo = (url: string): void => {
    logoError.hidden = true;
    logoImage.hidden = false;
    logoPlaceholder.hidden = true;
    setQrLogo(url);
  };

  const showNoLogo = (errorMessage?: string): void => {
    logoImage.hidden = true;
    logoPlaceholder.hidden = false;
    logoError.hidden = errorMessage === undefined;
    logoError.textContent = errorMessage ?? '';
    setQrLogo('');
  };

  const renderLogo = (): void => {
    const url = logoInput.value.trim();
    if (url === '') return showNoLogo();
    if (!isHttpsUrl(url)) return showNoLogo(invalidUrlMessage);
    // The same CORS request the QR makes, so what the preview shows is what the QR can use
    if (logoImage.getAttribute('src') === url && logoImage.complete) {
      return logoImage.naturalWidth > 0 ? showLogo(url) : showNoLogo(LOGO_ERROR_MESSAGE);
    }
    logoImage.src = url;
  };

  logoImage.addEventListener('load', () => {
    const url = logoInput.value.trim();
    if (isHttpsUrl(url)) showLogo(url);
  });
  logoImage.addEventListener('error', () => showNoLogo(LOGO_ERROR_MESSAGE));

  colorInput.addEventListener('input', () => renderColor(true));
  picker.addEventListener('input', () => {
    colorInput.value = picker.value.toUpperCase();
    renderColor(true);
  });
  swatches.forEach((swatch) =>
    swatch.addEventListener('click', () => {
      colorInput.value = swatch.dataset.color ?? '';
      renderColor(false);
      redrawQr();
    }),
  );
  logoInput.addEventListener('input', debounce(renderLogo));
  logoInput.addEventListener('change', renderLogo);

  // The swatches and the picker need JS: without it only the hex field is shown
  root.querySelectorAll<HTMLElement>('[data-needs-js]').forEach((element) => {
    element.hidden = false;
  });
  renderColor(false);
  if (logoInput.value.trim() !== '' && logoImage.complete && logoImage.naturalWidth === 0) showNoLogo(LOGO_ERROR_MESSAGE);
};

export const initBrandStudios = (): void => {
  document.querySelectorAll<HTMLElement>('[data-brand-studio]').forEach((root) => {
    const parts = findParts(root);
    if (parts) initBrandStudio(root, parts);
  });
};
