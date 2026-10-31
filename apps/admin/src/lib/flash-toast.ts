// Long enough to read a short sentence; it stays while the pointer or the focus is on it
const FLASH_VISIBLE_MS = 6000;

export const initFlashToast = (): void => {
  const toast = document.querySelector<HTMLElement>('[data-flash-toast]');
  if (!toast) return;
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
