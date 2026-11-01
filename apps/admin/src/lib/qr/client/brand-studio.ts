import { isBrandColor } from '@flavorview/utils/schemas/brand-color';
import { isAllowedPhotoUrl } from '@flavorview/utils/schemas/model-url';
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
  logoError: HTMLElement;
  // Every QR the brand recolors live (the cards and the Wi-Fi test QR); the logo only goes in the menu ones
  qrs: HTMLElement[];
  // Restaurant names and step numbers of the cards, in the brand color
  brandTexts: HTMLElement[];
};

const byId = <TElement extends HTMLElement>(id: string | undefined, type: new () => TElement): TElement | null => {
  const element = id ? document.getElementById(id) : null;
  return element instanceof type ? element : null;
};

const findParts = (root: HTMLElement): StudioParts | undefined => {
  const { colorInput, picker, contrast, logoInput, logoError, qr, extraQrs } = root.dataset;
  const parts = {
    colorInput: byId(colorInput, HTMLInputElement),
    picker: byId(picker, HTMLInputElement),
    contrast: byId(contrast, HTMLElement),
    logoInput: byId(logoInput, HTMLInputElement),
    logoError: byId(logoError, HTMLElement),
    qr: byId(qr, HTMLElement),
  };
  if (Object.values(parts).some((part) => part === null)) return undefined;
  const { qr: mainQr, ...fields } = parts as { [Key in keyof typeof parts]: NonNullable<(typeof parts)[Key]> };
  return {
    ...fields,
    swatches: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-brand-swatch]')),
    qrs: [mainQr, ...(extraQrs ?? '').split(' ').map((id) => byId(id, HTMLElement))].filter(
      (qrNode): qrNode is HTMLElement => qrNode !== null,
    ),
    brandTexts: Array.from(document.querySelectorAll<HTMLElement>('[data-qr-name], [data-qr-accent]')),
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
  const { colorInput, picker, swatches, contrast, logoInput, logoError, qrs, brandTexts } = parts;
  const logoQrs = qrs.filter((qr) => qr.dataset.qrCenter !== 'wifi');
  const invalidUrlMessage = logoInput.dataset.invalidMessage ?? LOGO_ERROR_MESSAGE;
  const filesUrl = root.dataset.filesUrl;
  // The upload field shows the logo; this probe makes the same CORS request as the QR, so the QR only gets a logo it can draw
  const logoProbe = new Image();
  logoProbe.crossOrigin = 'anonymous';

  const redrawQrs = (): void => qrs.forEach(remountMenuQr);
  const redrawQrsLater = debounce(redrawQrs);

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
    brandTexts.forEach((text) => (text.style.color = typedColor));
    qrs.forEach((qr) => (qr.dataset.brandColor = typedColor));
    if (isLive) redrawQrsLater();
  };

  const setQrLogo = (url: string): void => {
    const changed = logoQrs.filter((qr) => (qr.dataset.logoUrl ?? '') !== url);
    changed.forEach((qr) => {
      qr.dataset.logoUrl = url;
      remountMenuQr(qr);
    });
  };

  const showLogo = (url: string): void => {
    logoError.hidden = true;
    setQrLogo(url);
  };

  const showNoLogo = (errorMessage?: string): void => {
    logoError.hidden = errorMessage === undefined;
    logoError.textContent = errorMessage ?? '';
    setQrLogo('');
  };

  const renderLogo = (): void => {
    const url = logoInput.value.trim();
    if (url === '') return showNoLogo();
    if (!isAllowedPhotoUrl(url, filesUrl)) return showNoLogo(invalidUrlMessage);
    if (logoProbe.getAttribute('src') === url && logoProbe.complete) {
      return logoProbe.naturalWidth > 0 ? showLogo(url) : showNoLogo(LOGO_ERROR_MESSAGE);
    }
    logoProbe.src = url;
  };

  logoProbe.addEventListener('load', () => {
    const url = logoInput.value.trim();
    if (logoProbe.getAttribute('src') === url) showLogo(url);
  });
  logoProbe.addEventListener('error', () => {
    if (logoProbe.getAttribute('src') === logoInput.value.trim()) showNoLogo(LOGO_ERROR_MESSAGE);
  });

  colorInput.addEventListener('input', () => renderColor(true));
  picker.addEventListener('input', () => {
    colorInput.value = picker.value.toUpperCase();
    renderColor(true);
  });
  swatches.forEach((swatch) =>
    swatch.addEventListener('click', () => {
      colorInput.value = swatch.dataset.color ?? '';
      renderColor(false);
      redrawQrs();
    }),
  );
  logoInput.addEventListener('input', debounce(renderLogo));
  logoInput.addEventListener('change', renderLogo);

  // The swatches and the picker need JS: without it only the hex field is shown
  root.querySelectorAll<HTMLElement>('[data-needs-js]').forEach((element) => {
    element.hidden = false;
  });
  renderColor(false);
  if (logoInput.value.trim() !== '') renderLogo();
};

export const initBrandStudios = (): void => {
  document.querySelectorAll<HTMLElement>('[data-brand-studio]').forEach((root) => {
    const parts = findParts(root);
    if (parts) initBrandStudio(root, parts);
  });
};
