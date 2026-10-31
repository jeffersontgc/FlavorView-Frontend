import { MAX_PHOTO_BYTES, MAX_SCAN_PHOTOS, MIN_SCAN_PHOTOS } from '../scan-constants';

export { MAX_PHOTO_BYTES, MAX_SCAN_PHOTOS, MIN_SCAN_PHOTOS };

// Capture order: the low ring first, the top one last
export const SCAN_RINGS = ['low', 'mid', 'top'] as const;
export type ScanRing = (typeof SCAN_RINGS)[number];

// Photo targets per ring (spec §5: about 70 photos, 24 + 24 + 16)
export const RING_PHOTO_TARGETS: Readonly<Record<ScanRing, number>> = { low: 24, mid: 24, top: 16 };

// Width of one sector. The top ring uses wider sectors so 16 auto shots span 300° (≥ 270°)
export const RING_SECTOR_DEGREES: Readonly<Record<ScanRing, number>> = { low: 15, mid: 15, top: 20 };

export const FULL_TURN_DEGREES = 360;
export const HALF_TURN_DEGREES = 180;

// The top ring is complete with its photo target spread over at least this arc
export const TOP_RING_MIN_SPREAD_DEGREES = 270;

// Auto-capture: never two shots closer than this (sector mode)
export const MIN_SHUTTER_INTERVAL_MS = 350;
// Photo-count mode has no sectors, so shots are spaced in time to make the owner walk between them
export const PHOTO_COUNT_SHUTTER_INTERVAL_MS = 1200;

// A framing hint (off center, too close, too far) that stays the same this long stops blocking auto-capture:
// a patterned table can keep it on forever. The hint stays visible while photos are taken
export const SOFT_HINT_GRACE_MS = 3000;

// Sensor fallback (photo-count mode)
export const ORIENTATION_TIMEOUT_MS = 1500;
export const ORIENTATION_JITTER_DEGREES = 25;
// A single jump can be a magnetometer recalibration; this many jumps inside the window cannot
export const JITTER_STRIKES_TO_FALLBACK = 3;
export const JITTER_WINDOW_MS = 2000;

// Vibration on a completed ring (spec §4: a short vibration)
export const RING_DONE_VIBRATION_MS = 30;

export const JPEG_MIME_TYPE = 'image/jpeg';
