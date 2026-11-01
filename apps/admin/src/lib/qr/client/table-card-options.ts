import { QR_ACTION_MESSAGES, showFeedback } from '../init-menu-qrs';
import { buildTableCardPrintHref, type TableCardMode } from '../table-card';
import { downloadTableCardPng } from './table-card-png';

type OptionsParts = {
  radios: HTMLInputElement[];
  variants: HTMLElement[];
  downloads: HTMLElement[];
  printLink: HTMLAnchorElement | null;
  passwordOption: HTMLElement | null;
  passwordSwitch: HTMLInputElement | null;
  passwordLines: HTMLElement[];
  cardDownload: HTMLElement | null;
  wifiCard: HTMLElement | null;
};

const findParts = (root: HTMLElement): OptionsParts => ({
  radios: Array.from(root.querySelectorAll<HTMLInputElement>('input[name="cardMode"]')),
  variants: Array.from(root.querySelectorAll<HTMLElement>('[data-card-variant]')),
  downloads: Array.from(root.querySelectorAll<HTMLElement>('[data-download-variant]')),
  printLink: root.querySelector<HTMLAnchorElement>('[data-print-link]'),
  passwordOption: root.querySelector<HTMLElement>('[data-password-option]'),
  passwordSwitch: root.querySelector<HTMLInputElement>('[data-password-option] input'),
  passwordLines: Array.from(root.querySelectorAll<HTMLElement>('[data-card-password]')),
  cardDownload: root.querySelector<HTMLElement>('[data-card-download]'),
  wifiCard: root.querySelector<HTMLElement>('[data-card-variant="wifi"]'),
});

const readMode = (radios: HTMLInputElement[]): TableCardMode =>
  radios.find((radio) => radio.checked)?.value === 'wifi' ? 'wifi' : 'menu';

// The card choice drives the preview, the PNG download and the print link together
const bindTableCardOptions = (root: HTMLElement): void => {
  const parts = findParts(root);

  const render = (): void => {
    const mode = readMode(parts.radios);
    const isPasswordShown = mode === 'wifi' && Boolean(parts.passwordSwitch?.checked);
    parts.variants.forEach((variant) => (variant.hidden = variant.dataset.cardVariant !== mode));
    parts.downloads.forEach((download) => (download.hidden = download.dataset.downloadVariant !== mode));
    if (parts.passwordOption) parts.passwordOption.hidden = mode !== 'wifi';
    parts.passwordLines.forEach((line) => (line.hidden = !isPasswordShown));
    if (parts.printLink) parts.printLink.href = buildTableCardPrintHref({ mode, isPasswordShown });
  };

  parts.radios.forEach((radio) => radio.addEventListener('change', render));
  parts.passwordSwitch?.addEventListener('change', render);
  parts.cardDownload?.addEventListener('click', async () => {
    const { fileName, statusId } = parts.cardDownload?.dataset ?? {};
    try {
      if (!parts.wifiCard || !fileName) throw new Error('Nothing to download');
      await downloadTableCardPng(parts.wifiCard, fileName);
    } catch {
      showFeedback(statusId, QR_ACTION_MESSAGES.DOWNLOAD_FAILED);
    }
  });

  root.querySelectorAll<HTMLElement>('[data-needs-js]').forEach((element) => {
    element.hidden = false;
  });
  render();
};

export const initTableCardOptions = (): void => {
  document.querySelectorAll<HTMLElement>('[data-table-card-options]').forEach(bindTableCardOptions);
};
