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
  // Luma std-dev inside the reticle ellipse divided by the std-dev outside it (> 1 = something is there)
  centerContrast: number;
  // Share of pixels with a strong edge, over the whole frame
  edgeDensity: number;
  // Distance of the edge centroid from the reticle center, in reticle radii (0 = centered)
  centerOffset: number;
  // Spread of the edges around their centroid, in reticle radii (small = far away, large = too close)
  edgeSpread: number;
};

export type QualityHint = 'too_dark' | 'too_bright' | 'blurry' | 'off_center' | 'too_close' | 'too_far' | 'tilted' | 'ok';

export type QualityVerdict = { ok: boolean; hint: QualityHint };

// Framing hints are advice: edge geometry cannot tell a patterned tablecloth from a plate that overflows the
// reticle, so they only hold auto-capture back for a grace period (capture-session). Exposure, blur and tilt
// always block
export const SOFT_QUALITY_HINTS: readonly QualityHint[] = ['off_center', 'too_close', 'too_far'];

export const isSoftHint = (hint: QualityHint): boolean => SOFT_QUALITY_HINTS.includes(hint);

// What the ring tracker knows about the phone's motion when the frame was taken
export type PoseSignals = {
  isTilted: boolean;
  degreesPerSecond: number;
};

// First guesses for a 160 px wide frame: calibrate with real scans (spec §5)
export const QUALITY_THRESHOLDS = {
  minBrightness: 60,
  maxBrightness: 215,
  maxClippedRatio: 0.12,
  minSharpness: 40,
  // Turning faster than this smears the photo and outruns the shutter (a 10° sector every 350 ms is
  // 28.6°/s), so sectors would be skipped: "Más despacio"
  maxDegreesPerSecond: 30,
  maxCenterOffset: 0.45,
  // Low and mid ring frames show the wall behind the table outside the reticle, so a centered plate measures
  // 0.8-0.9 here (synthetic renders, Task 10); 1.15 blocked the whole low ring as "off_center"
  minCenterContrast: 0.7,
  // Edges spilling past the reticle: the plate fills the frame. A plate filling the reticle measured
  // 0.9-1.42 and a too-close one 1.55-1.98 (Task 10)
  maxEdgeSpread: 1.5,
  maxEdgeDensity: 0.35,
  // Edges bunched in the middle of the reticle: the plate is small
  minEdgeSpread: 0.35,
  // Gradient magnitude (|dx| + |dy| on luma) that counts as an edge
  edgeGradient: 48,
} as const;

export type QualityThresholds = typeof QUALITY_THRESHOLDS;

// Where the plate should sit, in frame fractions (both radii relative to the frame width, so the
// ellipse keeps its shape on any aspect ratio). Task 8 draws the reticle from the same numbers
export const RETICLE_ELLIPSE = {
  centerX: 0.5,
  centerY: 0.46,
  radiusX: 0.32,
  radiusY: 0.21,
} as const;

export const ANALYSIS_FRAME_WIDTH = 160;

const LUMA_RED = 0.299;
const LUMA_GREEN = 0.587;
const LUMA_BLUE = 0.114;
const RGBA_CHANNELS = 4;
const BLACK_CLIP_LEVEL = 8;
const WHITE_CLIP_LEVEL = 247;
const MID_GREY = 128;
// Below this std-dev the border counts as flat, so the contrast ratio does not explode
const MIN_BORDER_DEVIATION = 1;

type LumaFrame = { luma: Float32Array; width: number; height: number };

type RunningStats = { count: number; sum: number; sumOfSquares: number };

type EdgeStats = { count: number; sumX: number; sumY: number; sumX2: number; sumY2: number };

// Size of the downscaled frame Task 8 draws the video into before calling analyzeFrame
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

const getReticleDistance = (x: number, y: number, width: number, height: number): number => {
  const dx = (x - RETICLE_ELLIPSE.centerX * width) / (RETICLE_ELLIPSE.radiusX * width);
  const dy = (y - RETICLE_ELLIPSE.centerY * height) / (RETICLE_ELLIPSE.radiusY * width);
  return Math.sqrt(dx * dx + dy * dy);
};

const isInsideReticle = (x: number, y: number, width: number, height: number): boolean => getReticleDistance(x, y, width, height) <= 1;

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
      addSample(isInsideReticle(x, y, frame.width, frame.height) ? inside : outside, lumaAt(frame, x, y));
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

// Laplacian variance (inside the reticle, where the plate is) and edge geometry share one pass
const measureDetail = (frame: LumaFrame, edgeGradient: number) => {
  const laplacian = createStats();
  const edges: EdgeStats = { count: 0, sumX: 0, sumY: 0, sumX2: 0, sumY2: 0 };
  for (let y = 1; y < frame.height - 1; y++) {
    for (let x = 1; x < frame.width - 1; x++) {
      if (isInsideReticle(x, y, frame.width, frame.height)) addSample(laplacian, getLaplacian(frame, x, y));
      if (getGradient(frame, x, y) >= edgeGradient) addEdge(edges, x, y);
    }
  }
  return { sharpness: getVariance(laplacian), edges, innerPixels: Math.max(1, (frame.width - 2) * (frame.height - 2)) };
};

// Centroid offset and spread of the edges, both measured in reticle radii
const measureEdgeGeometry = (edges: EdgeStats, width: number, height: number) => {
  if (edges.count === 0) return { centerOffset: 0, edgeSpread: 0 };
  const meanX = edges.sumX / edges.count;
  const meanY = edges.sumY / edges.count;
  const radiusX = RETICLE_ELLIPSE.radiusX * width;
  const radiusY = RETICLE_ELLIPSE.radiusY * width;
  const varianceX = Math.max(0, edges.sumX2 / edges.count - meanX * meanX) / (radiusX * radiusX);
  const varianceY = Math.max(0, edges.sumY2 / edges.count - meanY * meanY) / (radiusY * radiusY);
  // A uniform ring of edges on the reticle has a normalized spread of 1 (variance 1/2 per axis)
  return { centerOffset: getReticleDistance(meanX, meanY, width, height), edgeSpread: Math.sqrt(varianceX + varianceY) };
};

const EMPTY_METRICS: FrameMetrics = {
  sharpness: 0,
  brightness: 0,
  clippedRatio: 1,
  centerContrast: 0,
  edgeDensity: 0,
  centerOffset: 0,
  edgeSpread: 0,
};

export const analyzeFrame = (frame: FrameData, thresholds: QualityThresholds = QUALITY_THRESHOLDS): FrameMetrics => {
  if (frame.width < 3 || frame.height < 3 || frame.data.length < frame.width * frame.height * RGBA_CHANNELS) return EMPTY_METRICS;
  const lumaFrame = toLumaFrame(frame);
  const { brightness, clippedRatio } = measureExposure(lumaFrame);
  const { sharpness, edges, innerPixels } = measureDetail(lumaFrame, thresholds.edgeGradient);
  const geometry = measureEdgeGeometry(edges, frame.width, frame.height);
  return { sharpness, brightness, clippedRatio, centerContrast: measureContrast(lumaFrame), edgeDensity: edges.count / innerPixels, ...geometry };
};

const getExposureHint = (metrics: FrameMetrics, thresholds: QualityThresholds): QualityHint | null => {
  if (metrics.brightness < thresholds.minBrightness) return 'too_dark';
  if (metrics.brightness > thresholds.maxBrightness) return 'too_bright';
  if (metrics.clippedRatio <= thresholds.maxClippedRatio) return null;
  return metrics.brightness < MID_GREY ? 'too_dark' : 'too_bright';
};

const getFramingHint = (metrics: FrameMetrics, thresholds: QualityThresholds): QualityHint | null => {
  if (metrics.centerOffset > thresholds.maxCenterOffset || metrics.centerContrast < thresholds.minCenterContrast) {
    // Edges everywhere with no contrast step at the reticle: the plate overflows it
    if (metrics.edgeSpread > thresholds.maxEdgeSpread) return 'too_close';
    return 'off_center';
  }
  if (metrics.edgeSpread > thresholds.maxEdgeSpread || metrics.edgeDensity > thresholds.maxEdgeDensity) return 'too_close';
  if (metrics.edgeSpread < thresholds.minEdgeSpread) return 'too_far';
  return null;
};

// One hint at a time, by priority: exposure > blur/speed > tilt > centering > distance > ok.
// The blocking hints come first, so a soft (framing) hint always means nothing else is wrong
export const evaluateQuality = (
  metrics: FrameMetrics,
  thresholds: QualityThresholds = QUALITY_THRESHOLDS,
  pose?: PoseSignals,
): QualityVerdict => {
  const exposureHint = getExposureHint(metrics, thresholds);
  if (exposureHint) return { ok: false, hint: exposureHint };
  const isMovingTooFast = (pose?.degreesPerSecond ?? 0) > thresholds.maxDegreesPerSecond;
  if (metrics.sharpness < thresholds.minSharpness || isMovingTooFast) return { ok: false, hint: 'blurry' };
  if (pose?.isTilted) return { ok: false, hint: 'tilted' };
  const framingHint = getFramingHint(metrics, thresholds);
  if (framingHint) return { ok: false, hint: framingHint };
  return { ok: true, hint: 'ok' };
};
