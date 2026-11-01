const READY_STATE = 'ready';
const LOADING_STATE = 'loading';

const waitForQr = (qr: HTMLElement): Promise<void> =>
  new Promise((resolve) => {
    if (qr.dataset.state !== LOADING_STATE) return resolve();
    const observer = new MutationObserver(() => {
      if (qr.dataset.state === LOADING_STATE) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(qr, { attributes: true, attributeFilter: ['data-state'] });
  });

// Opens the print dialog (where the owner picks "Guardar como PDF") once every QR of the card is drawn
export const initPrintPage = async (): Promise<void> => {
  document.querySelectorAll('[data-print-trigger]').forEach((button) => button.addEventListener('click', () => window.print()));
  const qrs = Array.from(document.querySelectorAll<HTMLElement>('[data-menu-qr]'));
  if (qrs.length === 0) return;
  await Promise.all(qrs.map(waitForQr));
  if (qrs.some((qr) => qr.dataset.state !== READY_STATE)) return;
  // One frame so the canvas is painted before the preview of the dialog is taken
  requestAnimationFrame(() => window.print());
};
