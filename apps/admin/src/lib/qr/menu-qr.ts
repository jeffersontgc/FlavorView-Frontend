import QRCodeStyling from 'qr-code-styling';
import { DEFAULT_QR_SIZE, DOWNLOAD_QR_SIZE, QR_FALLBACK_COLOR_VARIABLE } from './qr-constants';
import { prepareLogo } from './qr-logo';
import { buildQrOptions } from './qr-options';

export type MenuQrConfig = {
  menuUrl: string;
  brandColor?: string | null;
  logoUrl?: string | null;
  size?: number;
};

export type MenuQrHandle = {
  downloadPng: (fileName: string) => Promise<void>;
};

const resolveBrandColor = (brandColor: string | null | undefined): string =>
  brandColor || getComputedStyle(document.documentElement).getPropertyValue(QR_FALLBACK_COLOR_VARIABLE).trim();

// Renders the QR inside `container`. The logo is optional and never blocks the QR
export const mountMenuQr = async (container: HTMLElement, config: MenuQrConfig): Promise<MenuQrHandle> => {
  const color = resolveBrandColor(config.brandColor);
  const image = await prepareLogo(config.logoUrl);
  const baseOptions = { menuUrl: config.menuUrl, color, image };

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
  };
};
