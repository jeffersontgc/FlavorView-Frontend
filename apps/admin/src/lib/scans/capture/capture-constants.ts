import { MAX_PHOTO_BYTES, MAX_SCAN_PHOTOS, MIN_SCAN_PHOTOS } from '../scan-constants';

export { MAX_PHOTO_BYTES, MAX_SCAN_PHOTOS, MIN_SCAN_PHOTOS };

// Capture order: one turn around the plate at rim height, then one from above. The old middle turn left the
// flow: three turns and ~107 photos were too slow on a real phone
export const SCAN_RINGS = ['low', 'top'] as const;
export type ScanRing = (typeof SCAN_RINGS)[number];

// Every ring a stored or uploaded photo may carry: the API enum still accepts 'mid', and photos taken before
// the two-turn flow can come back from IndexedDB with it
export type PhotoRing = ScanRing | 'mid';

export const isScanRing = (ring: PhotoRing): ring is ScanRing => (SCAN_RINGS as readonly PhotoRing[]).includes(ring);

// Photo targets per ring: about 40 photos (24 + 16), twice the API floor of 20
export const RING_PHOTO_TARGETS: Readonly<Record<ScanRing, number>> = { low: 24, top: 16 };

// Width of one sector: 24 × 15° on the low ring. The top ring uses wider sectors so 16 auto shots span 300° (≥ 270°)
export const RING_SECTOR_DEGREES: Readonly<Record<ScanRing, number>> = { low: 15, top: 20 };

export const FULL_TURN_DEGREES = 360;
export const HALF_TURN_DEGREES = 180;

// The top ring is complete with its photo target spread over at least this arc
export const TOP_RING_MIN_SPREAD_DEGREES = 270;

// Auto-capture: never two shots closer than this (sector mode)
export const MIN_SHUTTER_INTERVAL_MS = 350;
// Photo-count mode has no sectors, so shots are spaced in time to make the owner walk between them
export const PHOTO_COUNT_SHUTTER_INTERVAL_MS = 1200;

// Sensor fallback (photo-count mode)
export const ORIENTATION_TIMEOUT_MS = 1500;
export const ORIENTATION_JITTER_DEGREES = 25;
// A single jump can be a magnetometer recalibration; this many jumps inside the window cannot
export const JITTER_STRIKES_TO_FALLBACK = 3;
export const JITTER_WINDOW_MS = 2000;

// Vibration on a completed ring (spec §4: a short vibration)
export const RING_DONE_VIBRATION_MS = 30;
// A tick on every photo, shorter than the ring one so the two feel different (Android only: iOS has no vibrate)
export const SHOT_VIBRATION_MS = 12;

export const JPEG_MIME_TYPE = 'image/jpeg';
