import { mountMenuQr, type MenuQrHandle } from './menu-qr';

const QR_SELECTOR = '[data-menu-qr]';
const DOWNLOAD_SELECTOR = '[data-qr-download]';
const COPY_SELECTOR = '[data-copy-link]';
const FEEDBACK_VISIBLE_MS = 2500;

export const QR_ACTION_MESSAGES = {
  COPIED: 'Copiado',
  COPY_FAILED: 'No se pudo copiar el enlace',
  DOWNLOAD_FAILED: 'No se pudo descargar el QR',
  RENDER_FAILED: 'No se pudo generar el QR',
} as const;

const handles = new Map<string, Promise<MenuQrHandle | undefined>>();
// QRs waiting to be drawn again: several changes in a row draw only once
const queuedRemounts = new Set<string>();

const mountNode = async (node: HTMLElement): Promise<MenuQrHandle | undefined> => {
  const { menuUrl, brandColor, logoUrl, size, qrCenter } = node.dataset;
  if (!menuUrl) return undefined;
  try {
    const handle = await mountMenuQr(node, {
      menuUrl,
      brandColor: brandColor || null,
      logoUrl: logoUrl || null,
      center: qrCenter === 'wifi' ? 'wifi' : 'logo',
      size: Number(size) || undefined,
    });
    node.dataset.state = 'ready';
    return handle;
  } catch {
    node.dataset.state = 'error';
    node.textContent = QR_ACTION_MESSAGES.RENDER_FAILED;
    return undefined;
  } finally {
    node.removeAttribute('aria-busy');
  }
};

// Draws a QR again after its data attributes changed (the brand studio recolors it live). Draws run one after
// another, and downloads always use the latest one
export const remountMenuQr = (node: HTMLElement): void => {
  if (!node.id || queuedRemounts.has(node.id)) return;
  queuedRemounts.add(node.id);
  const previous = handles.get(node.id) ?? Promise.resolve(undefined);
  handles.set(
    node.id,
    previous.then(() => {
      queuedRemounts.delete(node.id);
      return mountNode(node);
    }),
  );
};

// The latest drawing of a QR (undefined when it failed), e.g. to compose the full table card
export const getMenuQrHandle = (id: string): Promise<MenuQrHandle | undefined> => handles.get(id) ?? Promise.resolve(undefined);

export const showFeedback = (statusId: string | undefined, message: string): void => {
  const status = statusId ? document.getElementById(statusId) : null;
  if (!status) return;
  status.textContent = message;
  window.setTimeout(() => {
    if (status.textContent === message) status.textContent = '';
  }, FEEDBACK_VISIBLE_MS);
};

const copyText = async (text: string): Promise<void> => {
  await navigator.clipboard.writeText(text);
};

const bindDownload = (button: HTMLElement): void => {
  button.addEventListener('click', async () => {
    const { qrDownload, fileName, statusId } = button.dataset;
    const handle = qrDownload ? await handles.get(qrDownload) : undefined;
    if (!handle || !fileName) return showFeedback(statusId, QR_ACTION_MESSAGES.DOWNLOAD_FAILED);
    try {
      await handle.downloadPng(fileName);
    } catch {
      showFeedback(statusId, QR_ACTION_MESSAGES.DOWNLOAD_FAILED);
    }
  });
};

const bindCopy = (button: HTMLElement): void => {
  button.addEventListener('click', async () => {
    const { copyLink, statusId } = button.dataset;
    try {
      if (!copyLink) throw new Error('Nothing to copy');
      await copyText(copyLink);
      showFeedback(statusId, QR_ACTION_MESSAGES.COPIED);
    } catch {
      showFeedback(statusId, QR_ACTION_MESSAGES.COPY_FAILED);
    }
  });
};

export const initMenuQrs = (): void => {
  document.querySelectorAll<HTMLElement>(QR_SELECTOR).forEach((node) => {
    if (node.id) handles.set(node.id, mountNode(node));
  });
  document.querySelectorAll<HTMLElement>(DOWNLOAD_SELECTOR).forEach(bindDownload);
  document.querySelectorAll<HTMLElement>(COPY_SELECTOR).forEach(bindCopy);
};
