import type { Options } from 'qr-code-styling';
import { QR_BACKGROUND_COLOR } from './qr-constants';

// `data`: what the QR encodes (the menu URL, a Wi-Fi network...)
type QrOptionsInput = { data: string; color: string; size: number; image?: string };

// Exact style chosen by the owner (B1): rounded dots, level H, logo on a clear area
export const buildQrOptions = ({ data, color, size, image }: QrOptionsInput): Options => ({
  width: size,
  height: size,
  data,
  image,
  qrOptions: { errorCorrectionLevel: 'H' },
  imageOptions: { margin: 4, imageSize: 0.32, hideBackgroundDots: true },
  backgroundOptions: { color: QR_BACKGROUND_COLOR },
  dotsOptions: { type: 'rounded', color },
  cornersSquareOptions: { type: 'extra-rounded', color },
  cornersDotOptions: { type: 'dot', color },
});
