import { describe, expect, it } from 'vitest';
import { GOOD_METRICS } from './capture.test-helper';
import {
  analyzeFrame,
  evaluateQuality,
  getAnalysisSize,
  isSoftHint,
  QUALITY_THRESHOLDS,
  RETICLE_ELLIPSE,
  type FrameData,
  type FrameMetrics,
} from './quality-check';

// Synthetic frames at the analysis size of a portrait phone stream (1440×1920 → 160×213)
const WIDTH = 160;
const HEIGHT = 213;
const TABLE_LUMA = 120;
const TABLE_GRAIN = 16;

type Plate = { centerX: number; centerY: number; radiusX: number; radiusY: number };

// Deterministic noise, so the textured plate is the same on every run
const createRandom = (seed: number) => {
  let state = seed;
  return (): number => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

const buildFrame = (lumaAt: (x: number, y: number) => number): FrameData => {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const offset = (y * WIDTH + x) * 4;
      const luma = lumaAt(x, y);
      data[offset] = luma;
      data[offset + 1] = luma;
      data[offset + 2] = luma;
      data[offset + 3] = 255;
    }
  }
  return { data, width: WIDTH, height: HEIGHT };
};

const flatFrame = (luma: number): FrameData => buildFrame(() => luma);

const isOnPlate = (x: number, y: number, plate: Plate): boolean =>
  ((x - plate.centerX) / plate.radiusX) ** 2 + ((y - plate.centerY) / plate.radiusY) ** 2 <= 1;

// A textured plate (food has detail) on a table with fine, low-contrast grain: real tables are never perfectly
// flat, and the grain stays under the edge gradient so only the plate makes edges
const plateFrame = (plate: Plate): FrameData => {
  const random = createRandom(7);
  return buildFrame((x, y) => {
    const value = random();
    return isOnPlate(x, y, plate) ? 50 + Math.round(value * 160) : TABLE_LUMA + Math.round(value * TABLE_GRAIN);
  });
};

// The reticle the quality check analyses, scaled by `scale`
const reticlePlate = (scale: number, offsetX = 0, offsetY = 0): Plate => ({
  centerX: RETICLE_ELLIPSE.centerX * WIDTH + offsetX,
  centerY: RETICLE_ELLIPSE.centerY * HEIGHT + offsetY,
  radiusX: RETICLE_ELLIPSE.radiusX * WIDTH * scale,
  radiusY: RETICLE_ELLIPSE.radiusY * WIDTH * scale,
});

const boxBlur = (frame: FrameData, radius: number): FrameData =>
  buildFrame((x, y) => {
    let sum = 0;
    let count = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const sampleX = Math.min(WIDTH - 1, Math.max(0, x + dx));
        const sampleY = Math.min(HEIGHT - 1, Math.max(0, y + dy));
        sum += frame.data[(sampleY * WIDTH + sampleX) * 4] ?? 0;
        count++;
      }
    }
    return Math.round(sum / count);
  });

const hintOf = (frame: FrameData): string => evaluateQuality(analyzeFrame(frame)).hint;

describe('analyzeFrame + evaluateQuality on synthetic frames', () => {
  it('accepts a sharp plate centered in the reticle', () => {
    const metrics = analyzeFrame(plateFrame(reticlePlate(0.9)));

    expect(evaluateQuality(metrics)).toEqual({ ok: true, hint: 'ok' });
    expect(metrics.centerOffset).toBeLessThan(0.1);
  });

  it('says too_dark for a dark frame', () => {
    expect(hintOf(flatFrame(20))).toBe('too_dark');
  });

  it('says too_bright for a blown-out frame', () => {
    expect(hintOf(flatFrame(240))).toBe('too_bright');
  });

  it('says too_dark when crushed blacks dominate a mid-grey average', () => {
    // Half crushed black, half light grey: the mean is acceptable but 50% of the pixels are clipped
    const frame = buildFrame((x) => (x < WIDTH / 2 ? 0 : 200));

    expect(analyzeFrame(frame).clippedRatio).toBeGreaterThan(QUALITY_THRESHOLDS.maxClippedRatio);
    expect(hintOf(frame)).toBe('too_dark');
  });

  it('says blurry for the same plate out of focus', () => {
    const sharp = analyzeFrame(plateFrame(reticlePlate(0.9)));
    const blurred = analyzeFrame(boxBlur(boxBlur(plateFrame(reticlePlate(0.9)), 4), 4));

    expect(blurred.sharpness).toBeLessThan(QUALITY_THRESHOLDS.minSharpness);
    expect(blurred.sharpness).toBeLessThan(sharp.sharpness / 10);
    expect(evaluateQuality(blurred).hint).toBe('blurry');
  });

  it('says off_center for a plate in a corner', () => {
    const corner = { centerX: 30, centerY: 40, radiusX: 25, radiusY: 18 };

    expect(hintOf(plateFrame(corner))).toBe('off_center');
  });

  it('says too_far for a tiny plate in the middle', () => {
    expect(hintOf(plateFrame(reticlePlate(0.3)))).toBe('too_far');
  });

  it('says too_close when texture fills the whole frame', () => {
    const random = createRandom(3);

    expect(hintOf(buildFrame(() => 50 + Math.round(random() * 160)))).toBe('too_close');
  });

  it('handles an empty or undersized frame without throwing', () => {
    const tiny: FrameData = { data: new Uint8ClampedArray(2 * 2 * 4), width: 2, height: 2 };
    const truncated: FrameData = { data: new Uint8ClampedArray(10), width: WIDTH, height: HEIGHT };

    expect(evaluateQuality(analyzeFrame(tiny)).ok).toBe(false);
    expect(evaluateQuality(analyzeFrame(truncated)).ok).toBe(false);
  });
});

describe('evaluateQuality', () => {
  const withMetrics = (overrides: Partial<FrameMetrics>) => evaluateQuality({ ...GOOD_METRICS, ...overrides });

  it('says tilted for a tilted pose on a good frame', () => {
    expect(evaluateQuality(GOOD_METRICS, QUALITY_THRESHOLDS, { isTilted: true, degreesPerSecond: 0 }).hint).toBe('tilted');
  });

  it('says blurry when the phone turns faster than 30°/s', () => {
    expect(evaluateQuality(GOOD_METRICS, QUALITY_THRESHOLDS, { isTilted: false, degreesPerSecond: 30 }).ok).toBe(true);
    expect(evaluateQuality(GOOD_METRICS, QUALITY_THRESHOLDS, { isTilted: false, degreesPerSecond: 31 }).hint).toBe('blurry');
  });

  it('puts tilt before framing, so a soft hint never hides a blocking one', () => {
    const verdict = evaluateQuality({ ...GOOD_METRICS, centerOffset: 0.9 }, QUALITY_THRESHOLDS, { isTilted: true, degreesPerSecond: 0 });

    expect(verdict.hint).toBe('tilted');
  });

  it('puts exposure before blur', () => {
    expect(withMetrics({ brightness: 20, sharpness: 1 }).hint).toBe('too_dark');
  });

  it.each([
    [{ centerContrast: 0.69 }, 'off_center'],
    [{ centerContrast: 0.7 }, 'ok'],
    [{ centerOffset: 0.46 }, 'off_center'],
    [{ centerOffset: 0.45 }, 'ok'],
    [{ edgeSpread: 1.5 }, 'ok'],
    [{ edgeSpread: 1.51 }, 'too_close'],
    [{ edgeDensity: 0.36 }, 'too_close'],
    [{ edgeSpread: 0.35 }, 'ok'],
    [{ edgeSpread: 0.34 }, 'too_far'],
    [{ centerContrast: 0.5, edgeSpread: 1.6 }, 'too_close'],
    [{ brightness: 60 }, 'ok'],
    [{ brightness: 59 }, 'too_dark'],
    [{ brightness: 215 }, 'ok'],
    [{ brightness: 216 }, 'too_bright'],
    [{ sharpness: 40 }, 'ok'],
    [{ sharpness: 39 }, 'blurry'],
  ] as const)('%o gives %s', (overrides, hint) => {
    expect(withMetrics(overrides).hint).toBe(hint);
  });
});

describe('isSoftHint', () => {
  it('treats only the framing hints as soft', () => {
    expect(['off_center', 'too_close', 'too_far'].every((hint) => isSoftHint(hint as never))).toBe(true);
    expect(['too_dark', 'too_bright', 'blurry', 'tilted', 'ok'].some((hint) => isSoftHint(hint as never))).toBe(false);
  });
});

describe('getAnalysisSize', () => {
  it('scales the stream down to 160 px wide, keeping the aspect ratio', () => {
    expect(getAnalysisSize(1440, 1920)).toEqual({ width: 160, height: 213 });
    expect(getAnalysisSize(100, 50)).toEqual({ width: 100, height: 50 });
    expect(getAnalysisSize(0, 1920)).toEqual({ width: 0, height: 0 });
  });
});
