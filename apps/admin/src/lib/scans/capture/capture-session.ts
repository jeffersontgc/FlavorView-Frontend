import {
  isScanRing,
  MAX_SCAN_PHOTOS,
  MIN_SHUTTER_INTERVAL_MS,
  PHOTO_COUNT_SHUTTER_INTERVAL_MS,
  RING_DONE_VIBRATION_MS,
  SCAN_RINGS,
  SHOT_VIBRATION_MS,
  type ScanRing,
} from './capture-constants';
import {
  canFinish,
  getCurrentSector,
  getFirstIncompleteRing,
  getOverallCoverage,
  getPendingUploadCount,
  getRingCoverage,
  hasPhotoCountPhotos,
  hasPose,
  isCurrentSectorFilled,
} from './capture-selectors';
import type {
  CaptureEffect,
  CaptureEvent,
  CaptureNotice,
  CaptureSession,
  CaptureStatus,
  CaptureTransition,
  CapturedPhoto,
  DiscardReason,
  RestoredPhoto,
  UploadStopReason,
} from './capture-session-types';
import { smoothPlate } from './plate-ellipse';
import { evaluateQuality, isBlockingHint, QUALITY_THRESHOLDS, type FrameMetrics, type PoseSignals } from './quality-check';
import {
  checkOrientationTimeout,
  createRingTracker,
  forcePhotoCountMode,
  isPoseTilted,
  updateOrientation,
  type RingTrackerState,
  type TrackerMode,
} from './ring-tracker';

// Pure state machine for the guided capture (screen 4A) and the review/upload after it:
// idle → permission → capturing(ring) ⇄ paused → review → uploading → submitted.
// Every side effect (camera, vibration, IndexedDB, upload, submit) comes back as data for the UI to run

const ACTIVE_CAPTURE_STATUSES: readonly CaptureStatus[] = ['capturing', 'paused'];
const LEAVABLE_STATUSES: readonly CaptureStatus[] = ['permission', 'capturing', 'paused', 'review'];

const UPLOAD_STOP_NOTICES: Readonly<Record<UploadStopReason, CaptureNotice>> = {
  unauthorized: 'session_expired',
  scan_gone: 'scan_gone',
  scan_locked: 'scan_locked',
};

const unchanged = (session: CaptureSession): CaptureTransition => ({ session, effects: [] });

const isActiveCapture = (session: CaptureSession): boolean => ACTIVE_CAPTURE_STATUSES.includes(session.status);

const getMsSinceLastShot = (session: CaptureSession, nowMs: number): number =>
  session.lastShotAtMs === null ? Number.POSITIVE_INFINITY : nowMs - session.lastShotAtMs;

const getShutterInterval = (mode: TrackerMode): number => (mode === 'photo_count' ? PHOTO_COUNT_SHUTTER_INTERVAL_MS : MIN_SHUTTER_INTERVAL_MS);

// Auto-capture rule: capturing, a known mode, a frame that passed the blocking checks (framing and tilt
// hints are advice and never hold it back), an empty sector, the shutter rested
// (350 ms; 1.2 s in photo-count mode), room under the cap, and the current ring still incomplete
export const shouldCapture = (session: CaptureSession, isSectorFilled: boolean, isFrameAccepted: boolean, msSinceLast: number): boolean =>
  session.status === 'capturing' &&
  session.tracker.mode !== 'waiting' &&
  isFrameAccepted &&
  !isSectorFilled &&
  msSinceLast >= getShutterInterval(session.tracker.mode) &&
  session.photos.length < MAX_SCAN_PHOTOS &&
  !getRingCoverage(session, session.ring).isComplete;

export const createCaptureSession = (scanUuid: string, nowMs: number): CaptureSession => ({
  status: 'idle',
  scanUuid,
  ring: 'low',
  photos: [],
  uploadedIndexes: [],
  discardedCount: 0,
  lastShotAtMs: null,
  tracker: createRingTracker(nowMs),
  hint: 'ok',
  lastFrame: null,
  plate: null,
  notice: null,
});

const toCapturedPhoto = ({ index, ring, sector, headingDegrees, createdAt }: RestoredPhoto): CapturedPhoto => ({
  index,
  ring,
  sector,
  headingDegrees,
  capturedAtMs: createdAt,
});

// After a reload the photos come back from IndexedDB; the camera is not open yet (status idle)
export const restoreSession = (scanUuid: string, storedPhotos: readonly RestoredPhoto[], nowMs: number): CaptureSession => {
  const sorted = [...storedPhotos].sort((first, second) => first.createdAt - second.createdAt);
  const session: CaptureSession = {
    ...createCaptureSession(scanUuid, nowMs),
    photos: sorted.map(toCapturedPhoto),
    uploadedIndexes: sorted.filter(({ uploaded }) => uploaded).map(({ index }) => index),
  };
  const tracker = hasPhotoCountPhotos(session) ? forcePhotoCountMode(session.tracker, 'restored') : session.tracker;
  const restored = { ...session, tracker };
  return { ...restored, ring: getFirstIncompleteRing(restored) ?? 'top' };
};

const getFreeIndex = (photos: readonly CapturedPhoto[]): number => {
  const used = new Set(photos.map(({ index }) => index));
  let index = 0;
  while (used.has(index)) index++;
  return index;
};

// The switch to photo-count mode is announced once
const withTracker = (session: CaptureSession, tracker: RingTrackerState): CaptureSession => {
  const hasFallenBack = session.tracker.mode !== 'photo_count' && tracker.mode === 'photo_count';
  return { ...session, tracker, notice: hasFallenBack ? 'fallback_mode' : session.notice };
};

const advanceAfterRingDone = (session: CaptureSession, doneRing: ScanRing): CaptureSession => {
  const nextRing = SCAN_RINGS.find((ring) => ring !== doneRing && !getRingCoverage(session, ring).isComplete);
  return { ...session, ring: nextRing ?? doneRing };
};

const buildPhoto = (session: CaptureSession, nowMs: number): CapturedPhoto => ({
  index: getFreeIndex(session.photos),
  ring: session.ring,
  sector: getCurrentSector(session),
  headingDegrees: hasPose(session) ? session.tracker.unwrappedHeadingDegrees : null,
  capturedAtMs: nowMs,
});

// Records the shot right away (so a second frame 16 ms later cannot fire again) with a short tick and,
// when it completes the ring, a longer vibration and a move to the next incomplete ring
const takePhoto = (session: CaptureSession, nowMs: number): CaptureTransition => {
  const photo = buildPhoto(session, nowMs);
  const wasRingComplete = getRingCoverage(session, session.ring).isComplete;
  const photos = [...session.photos, photo];
  const notice = photos.length >= MAX_SCAN_PHOTOS ? 'max_photos' : session.notice;
  const next: CaptureSession = { ...session, photos, lastShotAtMs: nowMs, notice };
  const captureEffect: CaptureEffect = { type: 'capture', photo };
  if (wasRingComplete || !getRingCoverage(next, session.ring).isComplete) {
    return { session: next, effects: [captureEffect, { type: 'vibrate', durationMs: SHOT_VIBRATION_MS }] };
  }
  return { session: advanceAfterRingDone(next, session.ring), effects: [captureEffect, { type: 'vibrate', durationMs: RING_DONE_VIBRATION_MS }] };
};

const getPoseSignals = (session: CaptureSession): PoseSignals | undefined => {
  const { pose, degreesPerSecond } = session.tracker;
  return hasPose(session) && pose ? { isTilted: isPoseTilted(pose, session.ring), degreesPerSecond } : undefined;
};

const handleFrame = (session: CaptureSession, metrics: FrameMetrics, nowMs: number): CaptureTransition => {
  if (session.status !== 'capturing') return unchanged(session);
  const timed = withTracker(session, checkOrientationTimeout(session.tracker, nowMs));
  const quality = evaluateQuality(metrics, QUALITY_THRESHOLDS, getPoseSignals(timed));
  const next: CaptureSession = {
    ...timed,
    hint: quality.hint,
    lastFrame: { metrics, isAccepted: quality.ok, atMs: nowMs },
    plate: smoothPlate(timed.plate, metrics.plate),
  };
  if (!shouldCapture(next, isCurrentSectorFilled(next), quality.ok, getMsSinceLastShot(next, nowMs))) return unchanged(next);
  return takePhoto(next, nowMs);
};

// The manual shutter skips the sector rule, not the shutter rest, the cap or a useless frame.
// It waits for the mode to be known, so every photo-count photo (sector null) is one
const handleManualCapture = (session: CaptureSession, nowMs: number): CaptureTransition => {
  const isAllowed =
    session.status === 'capturing' &&
    session.tracker.mode !== 'waiting' &&
    session.photos.length < MAX_SCAN_PHOTOS &&
    getMsSinceLastShot(session, nowMs) >= MIN_SHUTTER_INTERVAL_MS &&
    !isBlockingHint(session.hint);
  return isAllowed ? takePhoto(session, nowMs) : unchanged(session);
};

const getStartTracker = (session: CaptureSession, isMotionGranted: boolean, nowMs: number): RingTrackerState => {
  const tracker = createRingTracker(nowMs);
  if (!isMotionGranted) return forcePhotoCountMode(tracker, 'sensor_denied');
  return hasPhotoCountPhotos(session) ? forcePhotoCountMode(tracker, 'restored') : tracker;
};

const getStartNotice = (tracker: RingTrackerState): CaptureNotice | null => {
  if (tracker.fallbackReason === 'sensor_denied') return 'sensor_denied';
  return tracker.mode === 'photo_count' ? 'fallback_mode' : null;
};

const handlePermissions = (session: CaptureSession, event: Extract<CaptureEvent, { type: 'permissions_resolved' }>): CaptureTransition => {
  if (session.status !== 'permission') return unchanged(session);
  if (event.camera !== 'granted') return unchanged({ ...session, notice: 'camera_denied' });
  const isMotionGranted = event.motion === 'granted';
  const tracker = getStartTracker(session, isMotionGranted, event.nowMs);
  return unchanged({ ...session, status: 'capturing', tracker, notice: getStartNotice(tracker), lastShotAtMs: null, plate: null });
};

const removePhoto = (session: CaptureSession, index: number): CaptureSession => ({
  ...session,
  photos: session.photos.filter((photo) => photo.index !== index),
});

// Undo drops the last shot and re-opens its sector (and its ring, if that shot had completed it).
// A photo the server already has is not undone: the API would keep it. A restored photo of the retired
// middle turn keeps the current ring
const handleUndo = (session: CaptureSession): CaptureTransition => {
  const lastPhoto = session.photos.at(-1);
  if (!isActiveCapture(session) || !lastPhoto || session.uploadedIndexes.includes(lastPhoto.index)) return unchanged(session);
  const ring = isScanRing(lastPhoto.ring) ? lastPhoto.ring : session.ring;
  const next = { ...removePhoto(session, lastPhoto.index), ring, lastShotAtMs: null };
  return { session: next, effects: [{ type: 'delete_photo', index: lastPhoto.index }] };
};

// blurry: the stored JPEG failed the full-size check; failed: the grab itself failed (nothing stored);
// storage_full: IndexedDB refused it, so capture pauses until the owner frees space
const handleDiscard = (session: CaptureSession, index: number, reason: DiscardReason): CaptureTransition => {
  if (!session.photos.some((photo) => photo.index === index)) return unchanged(session);
  const next = removePhoto(session, index);
  if (reason === 'blurry') return { session: { ...next, discardedCount: next.discardedCount + 1 }, effects: [{ type: 'delete_photo', index }] };
  if (reason === 'failed') return unchanged(next);
  return unchanged({ ...next, status: next.status === 'capturing' ? 'paused' : next.status, notice: 'storage_full' });
};

const handleFinish = (session: CaptureSession): CaptureTransition => {
  if (!isActiveCapture(session)) return unchanged(session);
  if (!canFinish(session)) return unchanged({ ...session, notice: 'ring_incomplete' });
  return { session: { ...session, status: 'review', notice: null }, effects: [{ type: 'release_camera' }, { type: 'start_upload' }] };
};

// Leaving keeps every photo: they stay in IndexedDB and restoreSession picks them up later
const handleExit = (session: CaptureSession): CaptureTransition =>
  LEAVABLE_STATUSES.includes(session.status) ? { session: { ...session, status: 'idle' }, effects: [{ type: 'release_camera' }] } : unchanged(session);

const handleOpen = (session: CaptureSession): CaptureTransition =>
  session.status === 'idle' ? { session: { ...session, status: 'permission', notice: null }, effects: [{ type: 'request_permissions' }] } : unchanged(session);

// Review → back to the camera for a missing sector or ring
const handleAddMore = (session: CaptureSession, ring: ScanRing | undefined): CaptureTransition => {
  if (session.status !== 'review') return unchanged(session);
  const nextRing = ring ?? getFirstIncompleteRing(session) ?? session.ring;
  return { session: { ...session, status: 'permission', ring: nextRing }, effects: [{ type: 'request_permissions' }] };
};

const submitIfReady = (session: CaptureSession): CaptureTransition =>
  session.status === 'uploading' && getPendingUploadCount(session) === 0
    ? { session, effects: [{ type: 'submit', coverage: getOverallCoverage(session) }] }
    : unchanged(session);

const handlePhotoUploaded = (session: CaptureSession, index: number): CaptureTransition => {
  if (session.uploadedIndexes.includes(index) || !session.photos.some((photo) => photo.index === index)) return unchanged(session);
  return submitIfReady({ ...session, uploadedIndexes: [...session.uploadedIndexes, index] });
};

const handleUploadStopped = (session: CaptureSession, reason: UploadStopReason): CaptureTransition => {
  const status = session.status === 'uploading' ? 'review' : session.status;
  const next = { ...session, status, notice: UPLOAD_STOP_NOTICES[reason] };
  return reason === 'unauthorized' ? { session: next, effects: [{ type: 'go_to_login' }] } : unchanged(next);
};

// "Crear modelo 3D": submit as soon as every photo is on the server
const handleCreateModel = (session: CaptureSession): CaptureTransition => {
  if (session.status !== 'review' || !canFinish(session)) return unchanged(session);
  const uploading: CaptureSession = { ...session, status: 'uploading' };
  const ready = submitIfReady(uploading);
  return ready.effects.length ? ready : { session: uploading, effects: [{ type: 'start_upload' }] };
};

const handleSubmitted = (session: CaptureSession): CaptureTransition =>
  session.status === 'uploading' ? { session: { ...session, status: 'submitted' }, effects: [{ type: 'clear_store' }] } : unchanged(session);

const moveStatus = (session: CaptureSession, from: CaptureStatus, to: CaptureStatus): CaptureTransition =>
  unchanged(session.status === from ? { ...session, status: to } : session);

export const transition = (session: CaptureSession, event: CaptureEvent): CaptureTransition => {
  switch (event.type) {
    case 'open':
      return handleOpen(session);
    case 'permissions_resolved':
      return handlePermissions(session, event);
    case 'orientation':
      return unchanged(withTracker(session, updateOrientation(session.tracker, event.reading)));
    case 'tick':
      return unchanged(withTracker(session, checkOrientationTimeout(session.tracker, event.nowMs)));
    case 'frame':
      return handleFrame(session, event.metrics, event.nowMs);
    case 'manual_capture':
      return handleManualCapture(session, event.nowMs);
    case 'photo_discarded':
      return handleDiscard(session, event.index, event.reason);
    case 'undo':
      return handleUndo(session);
    case 'pause':
      return moveStatus(session, 'capturing', 'paused');
    case 'resume':
      // The phone moved during the pause: the old plate outline would point at the wrong place
      return session.status === 'paused' ? unchanged({ ...session, status: 'capturing', plate: null }) : unchanged(session);
    case 'select_ring':
      return unchanged(isActiveCapture(session) ? { ...session, ring: event.ring } : session);
    case 'finish':
      return handleFinish(session);
    case 'exit':
      return handleExit(session);
    case 'add_more':
      return handleAddMore(session, event.ring);
    case 'photo_uploaded':
      return handlePhotoUploaded(session, event.index);
    case 'upload_stopped':
      return handleUploadStopped(session, event.reason);
    case 'create_model':
      return handleCreateModel(session);
    case 'submitted':
      return handleSubmitted(session);
    case 'submit_failed':
      return moveStatus(session, 'uploading', 'review');
    case 'dismiss_notice':
      return unchanged({ ...session, notice: null });
  }
};
