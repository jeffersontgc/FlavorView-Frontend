// Long enough to read a short sentence; it stays while the pointer or the focus is on it
const FLASH_VISIBLE_MS = 6000;

const TOAST_SELECTOR = '[data-flash-toast]';

const bindFlashToast = (toast: HTMLElement): void => {
  let hideTimer: number | undefined;

  const hide = () => toast.remove();
  const scheduleHide = () => {
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, FLASH_VISIBLE_MS);
  };
  const keepVisible = () => window.clearTimeout(hideTimer);

  toast.querySelector('[data-flash-close]')?.addEventListener('click', hide);
  toast.addEventListener('pointerenter', keepVisible);
  toast.addEventListener('pointerleave', scheduleHide);
  toast.addEventListener('focusin', keepVisible);
  toast.addEventListener('focusout', scheduleHide);
  scheduleHide();
};

export const initFlashToast = (): void => {
  const toast = document.querySelector<HTMLElement>(TOAST_SELECTOR);
  if (toast) bindFlashToast(toast);
};

// A success saved in the background, shown like the flash of a redirect (it replaces any toast on screen)
export const showFlashToast = (template: HTMLTemplateElement, message: string): void => {
  const toast = template.content.firstElementChild?.cloneNode(true);
  if (!(toast instanceof HTMLElement)) return;
  const messageElement = toast.querySelector('[data-flash-message]');
  if (messageElement) messageElement.textContent = message;
  document.querySelectorAll(TOAST_SELECTOR).forEach((current) => current.remove());
  document.body.append(toast);
  bindFlashToast(toast);
};
