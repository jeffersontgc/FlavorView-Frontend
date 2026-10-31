import { MAX_SCAN_PHOTOS, MIN_SCAN_PHOTOS, RING_PHOTO_TARGETS, SCAN_RINGS, type ScanRing } from './capture-constants';
import type { CaptureSession } from './capture-session-types';
import { computeRingCoverage, getLevel, getSectorIndex, type RingCoverage, type TrackerMode } from './ring-tracker';

// Read-only views of a CaptureSession for the screens (ring dial, level, tabs, review)

const PERCENT = 100;

export const getCaptureMode = (session: CaptureSession): TrackerMode => session.tracker.mode;

export const getRingCoverage = (session: CaptureSession, ring: ScanRing): RingCoverage =>
  computeRingCoverage(ring, session.photos, session.tracker.mode);

export const getRingCoverages = (session: CaptureSession): Record<ScanRing, RingCoverage> => ({
  low: getRingCoverage(session, 'low'),
  mid: getRingCoverage(session, 'mid'),
  top: getRingCoverage(session, 'top'),
});

export const areAllRingsComplete = (session: CaptureSession): boolean => SCAN_RINGS.every((ring) => getRingCoverage(session, ring).isComplete);

export const getFirstIncompleteRing = (session: CaptureSession): ScanRing | null =>
  SCAN_RINGS.find((ring) => !getRingCoverage(session, ring).isComplete) ?? null;

// 0..100 for the submit call: ring progress weighted by each ring's photo target
export const getOverallCoverage = (session: CaptureSession): number => {
  const totalTarget = SCAN_RINGS.reduce((sum, ring) => sum + RING_PHOTO_TARGETS[ring], 0);
  const covered = SCAN_RINGS.reduce((sum, ring) => sum + getRingCoverage(session, ring).progress * RING_PHOTO_TARGETS[ring], 0);
  return Math.round((covered / totalTarget) * PERCENT);
};

// Every ring complete (sector mode) or every photo target met (photo-count mode), with the KIRI floor.
// At the 150 cap no more photos fit, so whatever was taken can go
export const canFinish = (session: CaptureSession): boolean =>
  session.photos.length >= MIN_SCAN_PHOTOS && (areAllRingsComplete(session) || session.photos.length >= MAX_SCAN_PHOTOS);

export const hasPose = (session: CaptureSession): boolean => session.tracker.mode === 'sectors' && session.tracker.pose !== null;

export const getCurrentSector = (session: CaptureSession): number | null =>
  hasPose(session) ? getSectorIndex(session.ring, session.tracker.unwrappedHeadingDegrees) : null;

export const isCurrentSectorFilled = (session: CaptureSession): boolean => {
  const sector = getCurrentSector(session);
  if (sector === null) return false;
  return getRingCoverage(session, session.ring).filledSectors[sector] ?? false;
};

// -1..1 for the level on the right; null when there is no usable tilt (photo-count mode, no reading yet)
export const getSessionLevel = (session: CaptureSession): number | null =>
  hasPose(session) && session.tracker.pose ? getLevel(session.tracker.pose.pitchDownDegrees, session.ring) : null;

export const getPendingUploadCount = (session: CaptureSession): number =>
  session.photos.filter(({ index }) => !session.uploadedIndexes.includes(index)).length;

// Photos without a sector were taken in photo-count mode: their rings can only be judged by count
export const hasPhotoCountPhotos = (session: CaptureSession): boolean => session.photos.some(({ sector }) => sector === null);
