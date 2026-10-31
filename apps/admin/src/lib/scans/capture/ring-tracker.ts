import {
  FULL_TURN_DEGREES,
  HALF_TURN_DEGREES,
  JITTER_STRIKES_TO_FALLBACK,
  JITTER_WINDOW_MS,
  ORIENTATION_JITTER_DEGREES,
  ORIENTATION_TIMEOUT_MS,
  RING_PHOTO_TARGETS,
  RING_SECTOR_DEGREES,
  TOP_RING_MIN_SPREAD_DEGREES,
  type ScanRing,
} from './capture-constants';

// Tilt is measured as the camera pitch below the horizon: 0° = looking straight ahead, 90° = straight down.
// First guesses from the spec (§4.3): calibrate them with real phones
export const TILT_THRESHOLDS = {
  // Pitch below this is the low ring (phone near vertical, looking slightly down)
  lowRingMaxPitchDegrees: 27.5,
  // Pitch below this (and above the low limit) is the mid ring; anything steeper is the top ring
  midRingMaxPitchDegrees: 55,
  // Where the level sits at 0 for each ring
  ringTargetPitchDegrees: { low: 15, mid: 40, top: 70 } as Readonly<Record<ScanRing, number>>,
  // Pitch error that pushes the level to ±1
  levelRangeDegrees: 25,
  // Sideways roll of the screen that counts as a tilted phone ("Endereza el teléfono")
  maxRollDegrees: 15,
  // Looking almost straight down the heading is meaningless: it is held, not updated
  maxHeadingPitchDegrees: 80,
} as const;

export type TiltThresholds = typeof TILT_THRESHOLDS;

export type TrackerMode = 'waiting' | 'sectors' | 'photo_count';
// `restored`: photos taken in photo-count mode before a reload keep the session in that mode
export type FallbackReason = 'no_events' | 'jitter' | 'sensor_denied' | 'restored';

// A DeviceOrientationEvent reduced to plain data. iOS adds webkitCompassHeading; `isAbsolute` is true for
// Android's deviceorientationabsolute (alpha referenced to north)
export type OrientationReading = {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  compassHeading?: number | null;
  isAbsolute?: boolean;
  timestampMs: number;
};

export type CameraPose = {
  headingDegrees: number;
  pitchDownDegrees: number;
  rollDegrees: number;
};

export type RingTrackerState = {
  mode: TrackerMode;
  fallbackReason: FallbackReason | null;
  startedAtMs: number;
  pose: CameraPose | null;
  lastReadingAtMs: number | null;
  // Heading of the last accepted reading, used to unwrap the next one
  lastHeadingDegrees: number | null;
  // Degrees walked around the plate since the tracker started; negative when walking the other way
  unwrappedHeadingDegrees: number;
  degreesPerSecond: number;
  jitterStrikesAtMs: readonly number[];
};

export type SectorPhoto = {
  ring: ScanRing;
  sector: number | null;
  headingDegrees: number | null;
};

export type RingCoverage = {
  ring: ScanRing;
  photoCount: number;
  targetCount: number;
  filledSectors: readonly boolean[];
  spreadDegrees: number;
  // 0..1, drives the ring dial
  progress: number;
  isComplete: boolean;
};

const DEGREES_PER_RADIAN = 180 / Math.PI;
const MS_PER_SECOND = 1000;
// Smoothing of the angular speed (exponential moving average weight of the new sample)
const SPEED_SMOOTHING = 0.3;

const toRadians = (degrees: number): number => degrees / DEGREES_PER_RADIAN;
const toDegrees = (radians: number): number => radians * DEGREES_PER_RADIAN;
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const normalizeDegrees = (degrees: number): number => ((degrees % FULL_TURN_DEGREES) + FULL_TURN_DEGREES) % FULL_TURN_DEGREES;

// Signed shortest turn from one heading to another, in (-180, 180]: 350° → 10° is +20°
export const getShortestDelta = (fromDegrees: number, toDegrees: number): number => {
  const delta = normalizeDegrees(toDegrees - fromDegrees);
  return delta > HALF_TURN_DEGREES ? delta - FULL_TURN_DEGREES : delta;
};

const isFiniteNumber = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);

// The camera looks along the device's -z axis. Rotating it by alpha/beta/gamma (W3C Z-X'-Y'') gives a
// heading and pitch that stay stable near beta = 90°, where raw alpha and gamma degenerate
const toPoseFromEuler = (alpha: number, beta: number, gamma: number): CameraPose => {
  const [a, b, g] = [toRadians(alpha), toRadians(beta), toRadians(gamma)];
  const east = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const north = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  const pitchDownDegrees = toDegrees(Math.asin(clamp(Math.cos(b) * Math.cos(g), -1, 1)));
  const rollDegrees = toDegrees(Math.atan2(-Math.sin(g) * Math.cos(b), Math.sin(b)));
  return { headingDegrees: normalizeDegrees(toDegrees(Math.atan2(east, north))), pitchDownDegrees, rollDegrees };
};

// iOS alpha starts at an arbitrary zero on every page load; webkitCompassHeading is north-referenced, so it
// wins when present (sectors then mean the same side of the plate after a reload). Tilt always comes from beta/gamma
export const toCameraPose = (reading: OrientationReading): CameraPose | null => {
  const { alpha, beta, gamma, compassHeading } = reading;
  if (!isFiniteNumber(beta) || !isFiniteNumber(gamma)) return null;
  if (isFiniteNumber(compassHeading)) return { ...toPoseFromEuler(0, beta, gamma), headingDegrees: normalizeDegrees(compassHeading) };
  return isFiniteNumber(alpha) ? toPoseFromEuler(alpha, beta, gamma) : null;
};

const isNorthReferenced = (reading: OrientationReading): boolean => reading.isAbsolute === true || isFiniteNumber(reading.compassHeading);

export const createRingTracker = (nowMs: number): RingTrackerState => ({
  mode: 'waiting',
  fallbackReason: null,
  startedAtMs: nowMs,
  pose: null,
  lastReadingAtMs: null,
  lastHeadingDegrees: null,
  unwrappedHeadingDegrees: 0,
  degreesPerSecond: 0,
  jitterStrikesAtMs: [],
});

// Photo-count mode is sticky for the session: flipping back and forth would scramble the sectors
export const forcePhotoCountMode = (state: RingTrackerState, reason: FallbackReason): RingTrackerState =>
  state.mode === 'photo_count' ? state : { ...state, mode: 'photo_count', fallbackReason: reason };

export const checkOrientationTimeout = (state: RingTrackerState, nowMs: number): RingTrackerState =>
  state.mode === 'waiting' && nowMs - state.startedAtMs >= ORIENTATION_TIMEOUT_MS ? forcePhotoCountMode(state, 'no_events') : state;

const getPoseJump = (previous: CameraPose, next: CameraPose, isHeadingReliable: boolean): number => {
  const pitchJump = Math.abs(next.pitchDownDegrees - previous.pitchDownDegrees);
  if (!isHeadingReliable) return pitchJump;
  return Math.max(pitchJump, Math.abs(getShortestDelta(previous.headingDegrees, next.headingDegrees)));
};

const recordJitterStrike = (state: RingTrackerState, nowMs: number): RingTrackerState => {
  const strikes = [...state.jitterStrikesAtMs.filter((strikeAtMs) => nowMs - strikeAtMs <= JITTER_WINDOW_MS), nowMs];
  const next = { ...state, jitterStrikesAtMs: strikes };
  return strikes.length >= JITTER_STRIKES_TO_FALLBACK ? forcePhotoCountMode(next, 'jitter') : next;
};

const getSmoothedSpeed = (state: RingTrackerState, turnedDegrees: number, nowMs: number): number => {
  if (state.lastReadingAtMs === null || nowMs <= state.lastReadingAtMs) return state.degreesPerSecond;
  const sample = (Math.abs(turnedDegrees) * MS_PER_SECOND) / (nowMs - state.lastReadingAtMs);
  return state.degreesPerSecond + SPEED_SMOOTHING * (sample - state.degreesPerSecond);
};

// The walk starts at 0, or at the heading itself when it is north-referenced (sectors survive a reload)
const getUnwrappedHeading = (state: RingTrackerState, heading: number, reading: OrientationReading): number => {
  if (state.lastHeadingDegrees === null) return isNorthReferenced(reading) ? heading : 0;
  return state.unwrappedHeadingDegrees + getShortestDelta(state.lastHeadingDegrees, heading);
};

const acceptPose = (state: RingTrackerState, pose: CameraPose, reading: OrientationReading, thresholds: TiltThresholds): RingTrackerState => {
  const isHeadingReliable = pose.pitchDownDegrees <= thresholds.maxHeadingPitchDegrees;
  const heading = isHeadingReliable || state.lastHeadingDegrees === null ? pose.headingDegrees : state.lastHeadingDegrees;
  const turned = state.lastHeadingDegrees === null ? 0 : getShortestDelta(state.lastHeadingDegrees, heading);
  return {
    ...state,
    mode: state.mode === 'waiting' ? 'sectors' : state.mode,
    pose: { ...pose, headingDegrees: heading },
    lastReadingAtMs: reading.timestampMs,
    lastHeadingDegrees: heading,
    unwrappedHeadingDegrees: getUnwrappedHeading(state, heading, reading),
    degreesPerSecond: getSmoothedSpeed(state, turned, reading.timestampMs),
  };
};

// A jump > 25° between two readings is not a human moving a phone: it is not added to the walk, it only
// re-baselines the heading and counts as a strike
const rebaseAfterJump = (state: RingTrackerState, pose: CameraPose, nowMs: number): RingTrackerState => ({
  ...recordJitterStrike(state, nowMs),
  pose,
  lastReadingAtMs: nowMs,
  lastHeadingDegrees: pose.headingDegrees,
});

export const updateOrientation = (
  state: RingTrackerState,
  reading: OrientationReading,
  thresholds: TiltThresholds = TILT_THRESHOLDS,
): RingTrackerState => {
  if (state.mode === 'photo_count') return state;
  const pose = toCameraPose(reading);
  if (!pose) return state;
  const isHeadingReliable = pose.pitchDownDegrees <= thresholds.maxHeadingPitchDegrees;
  const hasJumped = state.pose !== null && getPoseJump(state.pose, pose, isHeadingReliable) > ORIENTATION_JITTER_DEGREES;
  return hasJumped ? rebaseAfterJump(state, pose, reading.timestampMs) : acceptPose(state, pose, reading, thresholds);
};

export const detectRingFromPitch = (pitchDownDegrees: number, thresholds: TiltThresholds = TILT_THRESHOLDS): ScanRing => {
  if (pitchDownDegrees < thresholds.lowRingMaxPitchDegrees) return 'low';
  return pitchDownDegrees < thresholds.midRingMaxPitchDegrees ? 'mid' : 'top';
};

// -1..1: positive means the camera points further down than the ring wants (raise the view), negative higher
export const getLevel = (pitchDownDegrees: number, ring: ScanRing, thresholds: TiltThresholds = TILT_THRESHOLDS): number =>
  clamp((pitchDownDegrees - thresholds.ringTargetPitchDegrees[ring]) / thresholds.levelRangeDegrees, -1, 1);

// Tilted = the screen is rolled sideways, or the height does not match the ring being captured
export const isPoseTilted = (pose: CameraPose, ring: ScanRing, thresholds: TiltThresholds = TILT_THRESHOLDS): boolean =>
  Math.abs(pose.rollDegrees) > thresholds.maxRollDegrees || detectRingFromPitch(pose.pitchDownDegrees, thresholds) !== ring;

export const getSectorCount = (ring: ScanRing): number => FULL_TURN_DEGREES / RING_SECTOR_DEGREES[ring];

// Works for both walking directions: -15° (counter-clockwise) lands in the last sector
export const getSectorIndex = (ring: ScanRing, unwrappedHeadingDegrees: number): number =>
  Math.floor(normalizeDegrees(unwrappedHeadingDegrees) / RING_SECTOR_DEGREES[ring]) % getSectorCount(ring);

const getFilledSectors = (ring: ScanRing, ringPhotos: readonly SectorPhoto[]): boolean[] => {
  const filled = new Array<boolean>(getSectorCount(ring)).fill(false);
  ringPhotos.forEach(({ sector }) => {
    if (sector !== null && sector >= 0 && sector < filled.length) filled[sector] = true;
  });
  return filled;
};

const getSpreadDegrees = (ringPhotos: readonly SectorPhoto[]): number => {
  const headings = ringPhotos.flatMap(({ headingDegrees }) => (headingDegrees === null ? [] : [headingDegrees]));
  if (headings.length < 2) return 0;
  return Math.min(FULL_TURN_DEGREES, Math.max(...headings) - Math.min(...headings));
};

const getSectorProgress = (ring: ScanRing, photoCount: number, filledSectors: readonly boolean[], spreadDegrees: number): number => {
  if (ring === 'top') return Math.min(photoCount / RING_PHOTO_TARGETS.top, spreadDegrees / TOP_RING_MIN_SPREAD_DEGREES, 1);
  return filledSectors.filter(Boolean).length / filledSectors.length;
};

// Low/mid: every 10° sector holds a good photo. Top: 16 photos spread over ≥ 270°.
// Photo-count mode ignores sectors: progress = good photos / target
export const computeRingCoverage = (ring: ScanRing, photos: readonly SectorPhoto[], mode: TrackerMode): RingCoverage => {
  const ringPhotos = photos.filter((photo) => photo.ring === ring);
  const targetCount = RING_PHOTO_TARGETS[ring];
  const filledSectors = getFilledSectors(ring, ringPhotos);
  const spreadDegrees = getSpreadDegrees(ringPhotos);
  const progress =
    mode === 'photo_count'
      ? Math.min(ringPhotos.length / targetCount, 1)
      : getSectorProgress(ring, ringPhotos.length, filledSectors, spreadDegrees);
  return { ring, photoCount: ringPhotos.length, targetCount, filledSectors, spreadDegrees, progress, isComplete: progress >= 1 };
};

export const getMissingSectors = (coverage: RingCoverage): number[] =>
  coverage.filledSectors.flatMap((isFilled, sector) => (isFilled ? [] : [sector]));
