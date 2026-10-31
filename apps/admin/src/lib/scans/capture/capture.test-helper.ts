import type { FrameMetrics } from './quality-check';
import type { OrientationReading } from './ring-tracker';

// Test-only builders for the capture core specs

// A frame that passes every quality threshold
export const GOOD_METRICS: FrameMetrics = {
  sharpness: 120,
  brightness: 128,
  clippedRatio: 0,
  centerContrast: 1.2,
  edgeDensity: 0.1,
  centerOffset: 0.1,
  edgeSpread: 1,
};

// Sharp and well exposed, but the plate sits away from the reticle: only the soft framing hint is wrong
export const OFF_CENTER_METRICS: FrameMetrics = { ...GOOD_METRICS, centerOffset: 0.9 };

export const DARK_METRICS: FrameMetrics = { ...GOOD_METRICS, brightness: 20 };

export const BLURRY_METRICS: FrameMetrics = { ...GOOD_METRICS, sharpness: 5 };

export const RING_PITCH_DEGREES = { low: 15, mid: 40, top: 70 } as const;

// With gamma = 0 the camera heading is -alpha and the pitch below the horizon is 90° - beta (roll 0)
export const readingAt = (headingDegrees: number, pitchDownDegrees: number, timestampMs: number): OrientationReading => ({
  alpha: (360 - headingDegrees) % 360,
  beta: 90 - pitchDownDegrees,
  gamma: 0,
  timestampMs,
});
