// Where the plate is in the analysis frame, estimated from its rim, and that estimate smoothed over time so
// the on-screen outline follows the plate without jitter. Pure: numbers in, numbers out

// Same convention as RETICLE_ELLIPSE: centers in frame fractions, both radii relative to the frame WIDTH
export type PlateEllipse = {
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  // 0..1: how well the rim points sit on one ellipse and how much of the turn around it they cover
  confidence: number;
};

export type SmoothedPlate = PlateEllipse & {
  // Shown on screen as the plate outline (with hysteresis, so it does not blink at the threshold)
  isConfident: boolean;
};

// One rim candidate per angle bin around the reticle center, in analysis-frame pixels
export type RimPoint = { x: number; y: number };

export const PLATE_FIT = {
  // Angle bins around the reticle center; each one holds its outermost edge pixel (the rim candidate)
  binCount: 24,
  // Bins that need a rim candidate (not at the edge of the search window) before an ellipse is fitted
  minCoveredShare: 0.6,
  // Mean |distance to the fitted ellipse − 1| at which the confidence drops to 0. A clean rim sits near 0.05
  maxResidual: 0.2,
} as const;

export const PLATE_SMOOTHING = {
  // Exponential moving average weight of a new frame (frames arrive ~10 per second: settles in ~0.3 s)
  geometryWeight: 0.35,
  confidenceWeight: 0.35,
  // The outline appears above this smoothed confidence and only disappears again below the lower one
  showConfidence: 0.5,
  hideConfidence: 0.35,
  // Below this the estimate is forgotten, so a later detection starts fresh instead of sliding in from far away
  forgetConfidence: 0.05,
} as const;

// A uniform ring of points at radius r has a per-axis variance of r²/2, so r = √(2·variance)
const RING_VARIANCE_FACTOR = 2;

type FrameSize = { width: number; height: number };

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const getMean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

const getVariance = (values: readonly number[], mean: number): number =>
  values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;

// Mean distance of the points from the fitted ellipse, in ellipse radii (0 = every point on it)
const getResidual = (points: readonly RimPoint[], centerX: number, centerY: number, radiusX: number, radiusY: number): number =>
  getMean(points.map(({ x, y }) => Math.abs(Math.hypot((x - centerX) / radiusX, (y - centerY) / radiusY) - 1)));

// Center from the mean of the rim points, radii from their second moments. `points` holds one point per
// covered bin; bins without a usable rim are left out by the caller
export const fitPlateEllipse = (points: readonly RimPoint[], frame: FrameSize, binCount: number = PLATE_FIT.binCount): PlateEllipse | null => {
  const coveredShare = points.length / binCount;
  if (coveredShare < PLATE_FIT.minCoveredShare || frame.width <= 0 || frame.height <= 0) return null;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const centerX = getMean(xs);
  const centerY = getMean(ys);
  const radiusX = Math.sqrt(RING_VARIANCE_FACTOR * getVariance(xs, centerX));
  const radiusY = Math.sqrt(RING_VARIANCE_FACTOR * getVariance(ys, centerY));
  if (radiusX <= 0 || radiusY <= 0) return null;
  const residual = getResidual(points, centerX, centerY, radiusX, radiusY);
  return {
    centerX: centerX / frame.width,
    centerY: centerY / frame.height,
    radiusX: radiusX / frame.width,
    radiusY: radiusY / frame.width,
    confidence: clamp01(coveredShare) * clamp01(1 - residual / PLATE_FIT.maxResidual),
  };
};

const blend = (previous: number, next: number, weight: number): number => previous + weight * (next - previous);

const decideConfident = (wasConfident: boolean, confidence: number): boolean =>
  confidence >= (wasConfident ? PLATE_SMOOTHING.hideConfidence : PLATE_SMOOTHING.showConfidence);

// Geometry follows a confident outline smoothly; when nothing was shown yet it jumps straight to the new
// estimate. A frame without a fit only lowers the confidence (the outline fades out on the last position)
export const smoothPlate = (previous: SmoothedPlate | null, next: PlateEllipse | null): SmoothedPlate | null => {
  const { geometryWeight, confidenceWeight, forgetConfidence } = PLATE_SMOOTHING;
  const confidence = blend(previous?.confidence ?? 0, next?.confidence ?? 0, confidenceWeight);
  const wasConfident = previous?.isConfident ?? false;
  const isConfident = decideConfident(wasConfident, confidence);
  if (!next) return previous && confidence >= forgetConfidence ? { ...previous, confidence, isConfident } : null;
  if (!previous || !wasConfident) return { ...next, confidence, isConfident };
  return {
    centerX: blend(previous.centerX, next.centerX, geometryWeight),
    centerY: blend(previous.centerY, next.centerY, geometryWeight),
    radiusX: blend(previous.radiusX, next.radiusX, geometryWeight),
    radiusY: blend(previous.radiusY, next.radiusY, geometryWeight),
    confidence,
    isConfident,
  };
};
