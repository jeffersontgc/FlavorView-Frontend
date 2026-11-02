import { fitPlateEllipse, PLATE_FIT, type PlateEllipse, type RimPoint } from './plate-ellipse';

// Live photo checks on a small frame (spec §5). Pure: it takes ImageData-like pixels, never the DOM

export type FrameData = {
  data: ArrayLike<number>;
  width: number;
  height: number;
};

export type FrameMetrics = {
  // Variance of the Laplacian of the luma inside the reticle (higher = sharper)
  sharpness: number;
  // Mean luma, 0..255
  brightness: number;
  // Share of pixels crushed to black (< 8) or blown to white (> 247)
  clippedRatio: number;
  // Luma std-dev inside the reticle ellipse divided by the std-dev outside it. Diagnostics only: the
  // background decides it as much as the plate, so no hint depends on it
  centerContrast: number;
  // Share of pixels with a strong edge inside the plate window (the reticle grown by EDGE_WINDOW_SCALE)
  edgeDensity: number;
  // Distance of the plate window's edge centroid from the reticle center, in reticle radii (0 = centered)
  centerOffset: number;
  // Spread of the plate window's edges around their centroid, in reticle radii (small = plate far away)
  edgeSpread: number;
  // The plate rim fitted as an ellipse, or null when the rim cannot be told apart from the background
  plate: PlateEllipse | null;
  // Distance of the fitted plate center from the reticle center, in reticle radii (0 without a plate)
  plateOffset: number;
};

export type QualityHint = 'too_dark' | 'too_bright' | 'blurry' | 'off_center' | 'too_close' | 'too_far' | 'tilted' | 'ok';

// ok: the frame may be captured. hint: the one thing to show, which can be an advisory hint even when ok
export type QualityVerdict = { ok: boolean; hint: QualityHint };

// Only exposure and blur make a photo useless, so only they hold the shutter back. Framing and tilt are
// advice shown as text: edge geometry cannot tell a patterned tablecloth from a plate that overflows the
// reticle (production iPhones sat on "Un paso atrás" forever), and the phone height comes from uncalibrated
// sensors. A slightly off-center or high photo still helps the reconstruction
export const BLOCKING_QUALITY_HINTS: readonly QualityHint[] = ['too_dark', 'too_bright', 'blurry'];

export const isBlockingHint = (hint: QualityHint): boolean => BLOCKING_QUALITY_HINTS.includes(hint);

// What the ring tracker knows about the phone's motion when the frame was taken
export type PoseSignals = {
  isTilted: boolean;
  degreesPerSecond: number;
};

// For a 160 px wide frame. Framing values are advisory (they never block); exposure and blur block
export const QUALITY_THRESHOLDS = {
  minBrightness: 60,
  maxBrightness: 215,
  maxClippedRatio: 0.12,
  // Why 15 and not 40: the frame is the video scaled down ~7-9×, so a hand-held smear of 5-10 px at full size
  // is about 1 px here and barely moves the Laplacian variance. A sharp plate rim alone (a ~60 luma step over
  // ~5% of the reticle) gives ~180 and food texture adds more, while a smooth dish (cream soup, purée in a
  // white bowl) can sit at 30-60 while perfectly sharp: 40 rejected those. Real motion blur (≥ 2 px here,
  // ≥ 15 px at full size) wipes the rim out and drops the variance under ~10, near the noise floor of a flat
  // area (~5). 15 sits just above that. Estimates, not phone measurements: check them with ?debug=1
  minSharpness: 15,
  // Turning faster than this smears the photo and outruns the shutter, so sectors would be skipped: "Más despacio"
  maxDegreesPerSecond: 30,
  // Plate (or edge centroid) farther than this from the reticle center, in reticle radii: "Centra el plato"
  maxCenterOffset: 0.45,
  // A fitted plate wider than this many reticle widths: "Un paso atrás"; narrower than the other: "Acércate"
  maxPlateScale: 1.25,
  minPlateScale: 0.55,
  // A per-frame plate fit below this confidence is ignored by the hints
  minPlateConfidence: 0.5,
  // Without a plate fit: edges bunched in the middle of the window mean a small plate ("Acércate")...
  minEdgeSpread: 0.35,
  // ...and almost no edges in the window mean the plate is not there ("Centra el plato")
  minEdgeDensity: 0.01,
  // Gradient magnitude (|dx| + |dy| on luma) that counts as an edge
  edgeGradient: 48,
} as const;

export type QualityThresholds = typeof QUALITY_THRESHOLDS;

// Where the plate should sit, in frame fractions (both radii relative to the frame width, so the
// ellipse keeps its shape on any aspect ratio). The on-screen guide is drawn from the same numbers
export const RETICLE_ELLIPSE = {
  centerX: 0.5,
  centerY: 0.46,
  radiusX: 0.32,
  radiusY: 0.21,
} as const;

// Distance and centering look only at the reticle grown by this factor: the plate plus a modest margin, so
// the tablecloth, the table and the wall around it no longer decide the hint
export const EDGE_WINDOW_SCALE = 1.5;
// A bin whose outermost edge sits this close to the window border sees background (or a plate too big for
// the window), not a rim; one this close to the center is food, not a rim
const RIM_MAX_DISTANCE = EDGE_WINDOW_SCALE * 0.9;
const RIM_MIN_DISTANCE = 0.25;

export const ANALYSIS_FRAME_WIDTH = 160;

const LUMA_RED = 0.299;
const LUMA_GREEN = 0.587;
const LUMA_BLUE = 0.114;
const RGBA_CHANNELS = 4;
const BLACK_CLIP_LEVEL = 8;
const WHITE_CLIP_LEVEL = 247;
const MID_GREY = 128;
const FULL_TURN_RADIANS = 2 * Math.PI;
// Below this std-dev the border counts as flat, so the contrast ratio does not explode
const MIN_BORDER_DEVIATION = 1;

type LumaFrame = { luma: Float32Array; width: number; height: number };

type RunningStats = { count: number; sum: number; sumOfSquares: number };

type EdgeStats = { count: number; sumX: number; sumY: number; sumX2: number; sumY2: number };

// The outermost edge pixel seen so far in one angle bin around the reticle center
type RimCandidate = { distance: number; x: number; y: number };

type ReticleOffset = { dx: number; dy: number };

// Size of the downscaled frame the browser draws the video into before calling analyzeFrame
export const getAnalysisSize = (sourceWidth: number, sourceHeight: number): { width: number; height: number } => {
  if (sourceWidth <= 0 || sourceHeight <= 0) return { width: 0, height: 0 };
  const width = Math.min(ANALYSIS_FRAME_WIDTH, sourceWidth);
  return { width, height: Math.max(1, Math.round((width * sourceHeight) / sourceWidth)) };
};

const toLumaFrame = ({ data, width, height }: FrameData): LumaFrame => {
  const luma = new Float32Array(width * height);
  for (let i = 0; i < luma.length; i++) {
    const offset = i * RGBA_CHANNELS;
    luma[i] = LUMA_RED * (data[offset] ?? 0) + LUMA_GREEN * (data[offset + 1] ?? 0) + LUMA_BLUE * (data[offset + 2] ?? 0);
  }
  return { luma, width, height };
};

const createStats = (): RunningStats => ({ count: 0, sum: 0, sumOfSquares: 0 });

const addSample = (stats: RunningStats, value: number): void => {
  stats.count += 1;
  stats.sum += value;
  stats.sumOfSquares += value * value;
};

const getVariance = ({ count, sum, sumOfSquares }: RunningStats): number => {
  if (count === 0) return 0;
  const mean = sum / count;
  return Math.max(0, sumOfSquares / count - mean * mean);
};

// Offset from the reticle center in reticle radii, per axis
const toReticleOffset = (x: number, y: number, width: number, height: number): ReticleOffset => ({
  dx: (x - RETICLE_ELLIPSE.centerX * width) / (RETICLE_ELLIPSE.radiusX * width),
  dy: (y - RETICLE_ELLIPSE.centerY * height) / (RETICLE_ELLIPSE.radiusY * width),
});

const getOffsetLength = ({ dx, dy }: ReticleOffset): number => Math.sqrt(dx * dx + dy * dy);

const getReticleDistance = (x: number, y: number, width: number, height: number): number =>
  getOffsetLength(toReticleOffset(x, y, width, height));

const lumaAt = (frame: LumaFrame, x: number, y: number): number => frame.luma[y * frame.width + x] ?? 0;

const getLaplacian = (frame: LumaFrame, x: number, y: number): number =>
  lumaAt(frame, x - 1, y) + lumaAt(frame, x + 1, y) + lumaAt(frame, x, y - 1) + lumaAt(frame, x, y + 1) - 4 * lumaAt(frame, x, y);

const getGradient = (frame: LumaFrame, x: number, y: number): number =>
  Math.abs(lumaAt(frame, x + 1, y) - lumaAt(frame, x - 1, y)) + Math.abs(lumaAt(frame, x, y + 1) - lumaAt(frame, x, y - 1));

const measureExposure = (frame: LumaFrame): { brightness: number; clippedRatio: number } => {
  let sum = 0;
  let clipped = 0;
  for (const value of frame.luma) {
    sum += value;
    if (value < BLACK_CLIP_LEVEL || value > WHITE_CLIP_LEVEL) clipped += 1;
  }
  const count = frame.luma.length;
  return { brightness: count ? sum / count : 0, clippedRatio: count ? clipped / count : 0 };
};

const measureContrast = (frame: LumaFrame): number => {
  const inside = createStats();
  const outside = createStats();
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      addSample(getReticleDistance(x, y, frame.width, frame.height) <= 1 ? inside : outside, lumaAt(frame, x, y));
    }
  }
  const borderDeviation = Math.max(Math.sqrt(getVariance(outside)), MIN_BORDER_DEVIATION);
  return Math.sqrt(getVariance(inside)) / borderDeviation;
};

const addEdge = (edges: EdgeStats, x: number, y: number): void => {
  edges.count += 1;
  edges.sumX += x;
  edges.sumY += y;
  edges.sumX2 += x * x;
  edges.sumY2 += y * y;
};

const getAngleBin = ({ dx, dy }: ReticleOffset): number => {
  const angle = (Math.atan2(dy, dx) + FULL_TURN_RADIANS) % FULL_TURN_RADIANS;
  return Math.min(PLATE_FIT.binCount - 1, Math.floor((angle / FULL_TURN_RADIANS) * PLATE_FIT.binCount));
};

const trackRimCandidate = (rim: (RimCandidate | null)[], offset: ReticleOffset, distance: number, x: number, y: number): void => {
  const bin = getAngleBin(offset);
  const current = rim[bin];
  if (!current || distance > current.distance) rim[bin] = { distance, x, y };
};

const isRimDistance = (distance: number): boolean => distance >= RIM_MIN_DISTANCE && distance <= RIM_MAX_DISTANCE;

const toRimPoints = (rim: readonly (RimCandidate | null)[]): RimPoint[] =>
  rim.flatMap((candidate) => (candidate && isRimDistance(candidate.distance) ? [{ x: candidate.x, y: candidate.y }] : []));

// Laplacian variance (inside the reticle), the edge geometry and the rim candidates (inside the plate
// window) share one pass
const measureDetail = (frame: LumaFrame, edgeGradient: number) => {
  const laplacian = createStats();
  const edges: EdgeStats = { count: 0, sumX: 0, sumY: 0, sumX2: 0, sumY2: 0 };
  const rim = new Array<RimCandidate | null>(PLATE_FIT.binCount).fill(null);
  let windowPixels = 0;
  for (let y = 1; y < frame.height - 1; y++) {
    for (let x = 1; x < frame.width - 1; x++) {
      const offset = toReticleOffset(x, y, frame.width, frame.height);
      const distance = getOffsetLength(offset);
      if (distance <= 1) addSample(laplacian, getLaplacian(frame, x, y));
      if (distance > EDGE_WINDOW_SCALE) continue;
      windowPixels += 1;
      if (getGradient(frame, x, y) < edgeGradient) continue;
      addEdge(edges, x, y);
      trackRimCandidate(rim, offset, distance, x, y);
    }
  }
  return { sharpness: getVariance(laplacian), edges, windowPixels: Math.max(1, windowPixels), rimPoints: toRimPoints(rim) };
};

// Centroid offset and spread of the window's edges, both in reticle radii. A uniform ring of edges on the
// reticle has a spread of 1; texture filling the whole window, EDGE_WINDOW_SCALE / √2 ≈ 1.06
const measureEdgeGeometry = (edges: EdgeStats, width: number, height: number) => {
  if (edges.count === 0) return { centerOffset: 0, edgeSpread: 0 };
  const meanX = edges.sumX / edges.count;
  const meanY = edges.sumY / edges.count;
  const radiusX = RETICLE_ELLIPSE.radiusX * width;
  const radiusY = RETICLE_ELLIPSE.radiusY * width;
  const varianceX = Math.max(0, edges.sumX2 / edges.count - meanX * meanX) / (radiusX * radiusX);
  const varianceY = Math.max(0, edges.sumY2 / edges.count - meanY * meanY) / (radiusY * radiusY);
  return { centerOffset: getReticleDistance(meanX, meanY, width, height), edgeSpread: Math.sqrt(varianceX + varianceY) };
};

const measurePlate = (rimPoints: readonly RimPoint[], width: number, height: number) => {
  const plate = fitPlateEllipse(rimPoints, { width, height });
  return { plate, plateOffset: plate ? getReticleDistance(plate.centerX * width, plate.centerY * height, width, height) : 0 };
};

const EMPTY_METRICS: FrameMetrics = {
  sharpness: 0,
  brightness: 0,
  clippedRatio: 1,
  centerContrast: 0,
  edgeDensity: 0,
  centerOffset: 0,
  edgeSpread: 0,
  plate: null,
  plateOffset: 0,
};

export const analyzeFrame = (frame: FrameData, thresholds: QualityThresholds = QUALITY_THRESHOLDS): FrameMetrics => {
  if (frame.width < 3 || frame.height < 3 || frame.data.length < frame.width * frame.height * RGBA_CHANNELS) return EMPTY_METRICS;
  const lumaFrame = toLumaFrame(frame);
  const { brightness, clippedRatio } = measureExposure(lumaFrame);
  const { sharpness, edges, windowPixels, rimPoints } = measureDetail(lumaFrame, thresholds.edgeGradient);
  return {
    sharpness,
    brightness,
    clippedRatio,
    centerContrast: measureContrast(lumaFrame),
    edgeDensity: edges.count / windowPixels,
    ...measureEdgeGeometry(edges, frame.width, frame.height),
    ...measurePlate(rimPoints, frame.width, frame.height),
  };
};

const getExposureHint = (metrics: FrameMetrics, thresholds: QualityThresholds): QualityHint | null => {
  if (metrics.brightness < thresholds.minBrightness) return 'too_dark';
  if (metrics.brightness > thresholds.maxBrightness) return 'too_bright';
  if (metrics.clippedRatio <= thresholds.maxClippedRatio) return null;
  return metrics.brightness < MID_GREY ? 'too_dark' : 'too_bright';
};

// A confident rim fit is the best evidence there is: its position and size decide
const getPlateHint = (plate: PlateEllipse, plateOffset: number, thresholds: QualityThresholds): QualityHint | null => {
  if (plateOffset > thresholds.maxCenterOffset) return 'off_center';
  const scale = plate.radiusX / RETICLE_ELLIPSE.radiusX;
  if (scale > thresholds.maxPlateScale) return 'too_close';
  return scale < thresholds.minPlateScale ? 'too_far' : null;
};

// Without a rim fit only the clear cases speak: nothing in the window, edges all on one side, or edges
// bunched in the middle. Texture everywhere says nothing: "too close" and "patterned tablecloth" look alike
const getEdgeHint = (metrics: FrameMetrics, thresholds: QualityThresholds): QualityHint | null => {
  if (metrics.edgeDensity < thresholds.minEdgeDensity || metrics.centerOffset > thresholds.maxCenterOffset) return 'off_center';
  return metrics.edgeSpread < thresholds.minEdgeSpread ? 'too_far' : null;
};

const getFramingHint = (metrics: FrameMetrics, thresholds: QualityThresholds): QualityHint | null =>
  metrics.plate && metrics.plate.confidence >= thresholds.minPlateConfidence
    ? getPlateHint(metrics.plate, metrics.plateOffset, thresholds)
    : getEdgeHint(metrics, thresholds);

// One hint at a time, by priority: exposure > blur/speed (both block) > tilt > centering > distance > ok
// (the last four are advice: shown, never blocking)
export const evaluateQuality = (
  metrics: FrameMetrics,
  thresholds: QualityThresholds = QUALITY_THRESHOLDS,
  pose?: PoseSignals,
): QualityVerdict => {
  const exposureHint = getExposureHint(metrics, thresholds);
  if (exposureHint) return { ok: false, hint: exposureHint };
  const isMovingTooFast = (pose?.degreesPerSecond ?? 0) > thresholds.maxDegreesPerSecond;
  if (metrics.sharpness < thresholds.minSharpness || isMovingTooFast) return { ok: false, hint: 'blurry' };
  if (pose?.isTilted) return { ok: true, hint: 'tilted' };
  return { ok: true, hint: getFramingHint(metrics, thresholds) ?? 'ok' };
};
