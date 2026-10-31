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

// Opens the print dialog (where the owner picks "Guardar como PDF") once the QR is drawn
export const initPrintPage = async (): Promise<void> => {
  document.querySelectorAll('[data-print-trigger]').forEach((button) => button.addEventListener('click', () => window.print()));
  const qr = document.querySelector<HTMLElement>('[data-menu-qr]');
  if (!qr) return;
  await waitForQr(qr);
  if (qr.dataset.state !== READY_STATE) return;
  // One frame so the canvas is painted before the preview of the dialog is taken
  requestAnimationFrame(() => window.print());
};
