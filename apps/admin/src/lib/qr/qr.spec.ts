import { afterEach, describe, expect, it, vi } from 'vitest';
import { getContrastRatioWithWhite, describeBrandContrast, BRAND_CONTRAST_MESSAGES } from './brand-contrast';
import { BRAND_SWATCHES } from './brand-constants';
import { LOGO_CANVAS_SIZE, LOGO_RADIUS_RATIO, QR_BACKGROUND_COLOR } from './qr-constants';
import { prepareLogo } from './qr-logo';
import { buildQrOptions } from './qr-options';

const LOGO_DATA_URL = 'data:image/png;base64,bG9nbw==';

type ImageOutcome = 'load' | 'error';

// A browser Image stand-in: it loads (or fails) on the next tick, like a real one
const stubImage = (outcome: ImageOutcome, naturalWidth = 300, naturalHeight = 200) => {
  const created: { src: string; crossOrigin: string | null }[] = [];
  class FakeImage {
    crossOrigin: string | null = null;
    naturalWidth = naturalWidth;
    naturalHeight = naturalHeight;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(value: string) {
      created.push({ src: value, crossOrigin: this.crossOrigin });
      queueMicrotask(() => (outcome === 'load' ? this.onload?.() : this.onerror?.()));
    }
  }
  vi.stubGlobal('Image', FakeImage);
  return created;
};

const stubCanvas = (hasContext: boolean) => {
  const context = { beginPath: vi.fn(), roundRect: vi.fn(), clip: vi.fn(), drawImage: vi.fn() };
  const canvas = { width: 0, height: 0, getContext: () => (hasContext ? context : null), toDataURL: () => LOGO_DATA_URL };
  vi.stubGlobal('document', { createElement: () => canvas });
  return { canvas, context };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buildQrOptions', () => {
  it('pins the B1 style: level H, rounded dots in the brand color on white, logo with a clear area', () => {
    const options = buildQrOptions({ menuUrl: 'https://flavorview.app/menu/la-terraza', color: '#1F4E5F', size: 196, image: LOGO_DATA_URL });

    expect(options).toEqual({
      width: 196,
      height: 196,
      data: 'https://flavorview.app/menu/la-terraza',
      image: LOGO_DATA_URL,
      qrOptions: { errorCorrectionLevel: 'H' },
      imageOptions: { margin: 4, imageSize: 0.32, hideBackgroundDots: true },
      backgroundOptions: { color: QR_BACKGROUND_COLOR },
      dotsOptions: { type: 'rounded', color: '#1F4E5F' },
      cornersSquareOptions: { type: 'extra-rounded', color: '#1F4E5F' },
      cornersDotOptions: { type: 'dot', color: '#1F4E5F' },
    });
  });

  it('builds a QR without a logo', () => {
    expect(buildQrOptions({ menuUrl: 'https://x.test/menu/a', color: '#000000', size: 1024 }).image).toBeUndefined();
  });
});

describe('prepareLogo (rounded logo with fallback)', () => {
  it('skips the logo when the restaurant has none', async () => {
    const created = stubImage('load');

    expect(await prepareLogo(null)).toBeUndefined();
    expect(await prepareLogo('')).toBeUndefined();
    expect(created).toHaveLength(0);
  });

  it('crops the logo to a centered square with rounded corners, loaded with CORS', async () => {
    const created = stubImage('load', 300, 200);
    const { canvas, context } = stubCanvas(true);

    const dataUrl = await prepareLogo('https://cdn.example.com/logo.png');

    expect(dataUrl).toBe(LOGO_DATA_URL);
    expect(created).toEqual([{ src: 'https://cdn.example.com/logo.png', crossOrigin: 'anonymous' }]);
    expect(canvas.width).toBe(LOGO_CANVAS_SIZE);
    expect(context.roundRect).toHaveBeenCalledWith(0, 0, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE * LOGO_RADIUS_RATIO);
    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 50, 0, 200, 200, 0, 0, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE);
  });

  it('falls back to no logo when it cannot be loaded (CORS, 404)', async () => {
    stubImage('error');
    stubCanvas(true);

    expect(await prepareLogo('https://no-cors.example.com/logo.png')).toBeUndefined();
  });

  it('falls back to no logo when the canvas is unavailable', async () => {
    stubImage('load');
    stubCanvas(false);

    expect(await prepareLogo('https://cdn.example.com/logo.png')).toBeUndefined();
  });
});

describe('brand contrast', () => {
  it('measures the contrast of white text on the brand color', () => {
    expect(getContrastRatioWithWhite('#000000')).toBeCloseTo(21);
    expect(getContrastRatioWithWhite('#FFFFFF')).toBeCloseTo(1);
    expect(getContrastRatioWithWhite('#767676')).toBeCloseTo(4.54, 2);
  });

  it('accepts every suggested swatch', () => {
    expect(BRAND_SWATCHES.every(({ color }) => describeBrandContrast(color).kind === 'ok')).toBe(true);
  });

  it.each([
    ['', 'default', BRAND_CONTRAST_MESSAGES.DEFAULT],
    ['   ', 'default', BRAND_CONTRAST_MESSAGES.DEFAULT],
    ['rojo', 'invalid', BRAND_CONTRAST_MESSAGES.INVALID],
    ['#12345', 'invalid', BRAND_CONTRAST_MESSAGES.INVALID],
    ['#767676', 'ok', `${BRAND_CONTRAST_MESSAGES.OK} (4.54:1)`],
    // 4.478: below the threshold, and never labeled as if it reached it
    ['#777777', 'low', `${BRAND_CONTRAST_MESSAGES.LOW} (4.47:1)`],
    ['#FFFFFF', 'low', `${BRAND_CONTRAST_MESSAGES.LOW} (1.00:1)`],
  ])('describes "%s" as %s', (typed, kind, message) => {
    expect(describeBrandContrast(typed)).toEqual({ kind, message });
  });
});
