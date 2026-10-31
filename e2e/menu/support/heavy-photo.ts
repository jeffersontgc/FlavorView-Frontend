import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { CACHE_DIR } from '../../support/paths';

// A phone-camera-sized photo (4032 × 3024 JPEG, about 2.7 MB), so the menu specs see what owners really upload: the
// cover and the dish photos of the full menu use it. Generated once into e2e/.cache (git-ignored), not committed.

export const HEAVY_PHOTO_FILE = join(CACHE_DIR, 'menu-heavy-photo.jpg');

const PHOTO_WIDTH = 4032;
const PHOTO_HEIGHT = 3024;
// Fine grain upscaled 2x compresses like a real photo: about 2.7 MB at quality 85
const GRAIN_SCALE = 2;
const GRAIN_SIGMA = 14;
const JPEG_QUALITY = 85;
const WARM_BACKGROUND = { r: 170, g: 110, b: 70 };

const renderHeavyPhoto = async (): Promise<Buffer> => {
  const grain = await sharp({
    create: {
      width: PHOTO_WIDTH / GRAIN_SCALE,
      height: PHOTO_HEIGHT / GRAIN_SCALE,
      channels: 3,
      background: WARM_BACKGROUND,
      noise: { type: 'gaussian', mean: 120, sigma: GRAIN_SIGMA },
    },
  })
    .png()
    .toBuffer();
  return sharp(grain).resize(PHOTO_WIDTH, PHOTO_HEIGHT, { kernel: 'cubic' }).modulate({ saturation: 1.3 }).jpeg({ quality: JPEG_QUALITY }).toBuffer();
};

// Both workers may ask at once: each writes its own temporary file and renames it into place
export const ensureHeavyPhoto = async (workerSlot: number): Promise<string> => {
  if (existsSync(HEAVY_PHOTO_FILE)) return HEAVY_PHOTO_FILE;
  mkdirSync(CACHE_DIR, { recursive: true });
  const temporaryFile = `${HEAVY_PHOTO_FILE}.${workerSlot}.tmp`;
  writeFileSync(temporaryFile, await renderHeavyPhoto());
  renameSync(temporaryFile, HEAVY_PHOTO_FILE);
  return HEAVY_PHOTO_FILE;
};
