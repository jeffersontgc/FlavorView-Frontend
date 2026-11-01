import QRCodeStyling from 'qr-code-styling';
import { DEFAULT_QR_SIZE, DOWNLOAD_QR_SIZE, QR_FALLBACK_COLOR_VARIABLE } from './qr-constants';
import { prepareLogo } from './qr-logo';
import { buildQrOptions } from './qr-options';
import { drawWifiBadge } from './qr-wifi-badge';

// What sits in the middle of the QR: the restaurant's logo (menu) or the Wi-Fi badge
export type QrCenter = 'logo' | 'wifi';

export type MenuQrConfig = {
  // What the QR encodes: the menu URL, or a `WIFI:` payload
  menuUrl: string;
  brandColor?: string | null;
  logoUrl?: string | null;
  center?: QrCenter;
  size?: number;
};

export type MenuQrHandle = {
  downloadPng: (fileName: string) => Promise<void>;
  // A PNG of the QR at `size`, to compose the full table card
  exportPng: (size: number) => Promise<Blob>;
};

const resolveBrandColor = (brandColor: string | null | undefined): string =>
  brandColor || getComputedStyle(document.documentElement).getPropertyValue(QR_FALLBACK_COLOR_VARIABLE).trim();

const prepareCenterImage = (center: QrCenter, logoUrl: string | null | undefined, color: string): Promise<string | undefined> =>
  center === 'wifi' ? Promise.resolve(drawWifiBadge(color)) : prepareLogo(logoUrl);

// Renders the QR inside `container`. The logo is optional and never blocks the QR
export const mountMenuQr = async (container: HTMLElement, config: MenuQrConfig): Promise<MenuQrHandle> => {
  const color = resolveBrandColor(config.brandColor);
  const image = await prepareCenterImage(config.center ?? 'logo', config.logoUrl, color);
  const baseOptions = { data: config.menuUrl, color, image };

  const qr = new QRCodeStyling(buildQrOptions({ ...baseOptions, size: config.size ?? DEFAULT_QR_SIZE }));
  container.replaceChildren();
  qr.append(container);

  return {
    // A larger copy is exported so the PNG stays sharp when printed
    downloadPng: (fileName) =>
      new QRCodeStyling(buildQrOptions({ ...baseOptions, size: DOWNLOAD_QR_SIZE })).download({
        name: fileName,
        extension: 'png',
      }),
    exportPng: async (size) => {
      const png = await new QRCodeStyling(buildQrOptions({ ...baseOptions, size })).getRawData('png');
      if (!(png instanceof Blob)) throw new Error('The QR could not be exported');
      return png;
    },
  };
};
