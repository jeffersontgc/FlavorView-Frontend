import type { Locator, Page } from '@playwright/test';

// Helpers of the image upload spec: a big photo made in the browser, the crop step, and the size of a stored WebP

export type PixelSize = { width: number; height: number };

const RIFF_TAG = 'RIFF';
const WEBP_TAG = 'WEBP';
const MAX_14_BITS = 0x3fff;

/**
 * Width and height of a WebP from its header (lossy VP8, lossless VP8L or extended VP8X), so the spec checks the
 * stored file itself and not what the page says about it
 */
export const readWebpSize = (bytes: Buffer): PixelSize => {
  if (bytes.toString('latin1', 0, 4) !== RIFF_TAG || bytes.toString('latin1', 8, 12) !== WEBP_TAG) {
    throw new Error('Not a WebP file');
  }
  const chunk = bytes.toString('latin1', 12, 16);
  if (chunk === 'VP8 ') return { width: bytes.readUInt16LE(26) & MAX_14_BITS, height: bytes.readUInt16LE(28) & MAX_14_BITS };
  if (chunk === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & MAX_14_BITS) + 1, height: ((bits >> 14) & MAX_14_BITS) + 1 };
  }
  if (chunk === 'VP8X') return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  throw new Error(`Unknown WebP chunk ${chunk}`);
};

export const fetchStoredImage = async (url: string): Promise<{ contentType: string; size: PixelSize }> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Stored image answered ${response.status}`);
  return { contentType: response.headers.get('content-type') ?? '', size: readWebpSize(Buffer.from(await response.arrayBuffer())) };
};

// A large landscape "phone photo" (JPEG), drawn by the browser so the suite needs no image library
export const makeLandscapePhoto = async (page: Page, size: PixelSize = { width: 4032, height: 3024 }): Promise<Buffer> => {
  const dataUrl = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#7a3b1d');
    gradient.addColorStop(1, '#e8c39e');
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#fafafa';
    context.beginPath();
    context.ellipse(width / 2, height / 2, width * 0.28, height * 0.3, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#b4441f';
    context.beginPath();
    context.ellipse(width / 2, height / 2, width * 0.16, height * 0.17, 0, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL('image/jpeg', 0.9);
  }, size);
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
};

export const getCropDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Recorta la foto' });

// Zooms in, drags the photo a bit and keeps the crop
export const cropAndUse = async (page: Page): Promise<void> => {
  const dialog = getCropDialog(page);
  await dialog.waitFor();
  await dialog.getByRole('button', { name: 'Acercar' }).click();
  const frame = dialog.getByRole('img', { name: /Encuadre de la foto/ });
  const box = await frame.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2 + 20, { steps: 4 });
    await page.mouse.up();
  }
  await frame.press('ArrowLeft');
  await dialog.getByRole('button', { name: 'Usar foto' }).click();
  await dialog.waitFor({ state: 'detached' });
};
