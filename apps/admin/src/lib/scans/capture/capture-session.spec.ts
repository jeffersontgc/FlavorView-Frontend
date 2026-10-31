import { describe, expect, it } from 'vitest';
import { MAX_SCAN_PHOTOS, MIN_SCAN_PHOTOS, SOFT_HINT_GRACE_MS } from './capture-constants';
import { canFinish, getRingCoverage, getOverallCoverage } from './capture-selectors';
import { createCaptureSession, restoreSession, shouldCapture, transition } from './capture-session';
import type { CaptureEffect, CaptureEvent, CaptureSession, CapturedPhoto, RestoredPhoto } from './capture-session-types';
import { BLURRY_METRICS, DARK_METRICS, GOOD_METRICS, OFF_CENTER_METRICS, readingAt, RING_PITCH_DEGREES } from './capture.test-helper';
import type { FrameMetrics } from './quality-check';

const SCAN_UUID = '6f1c2b8e-3a4d-4e5f-9a0b-1c2d3e4f5a6b';
const TOO_CLOSE_METRICS: FrameMetrics = { ...GOOD_METRICS, edgeSpread: 1.8 };

type Run = { session: CaptureSession; effects: CaptureEffect[] };

const run = (session: CaptureSession, events: readonly CaptureEvent[]): Run =>
  events.reduce<Run>(
    (accumulated, event) => {
      const next = transition(accumulated.session, event);
      return { session: next.session, effects: [...accumulated.effects, ...next.effects] };
    },
    { session, effects: [] },
  );

const startCapture = (motion: 'granted' | 'denied'): CaptureSession =>
  run(createCaptureSession(SCAN_UUID, 0), [{ type: 'open' }, { type: 'permissions_resolved', camera: 'granted', motion, nowMs: 0 }]).session;

const frame = (nowMs: number, metrics: FrameMetrics = GOOD_METRICS): CaptureEvent => ({ type: 'frame', metrics, nowMs });

const orientation = (heading: number, nowMs: number, pitch: number = RING_PITCH_DEGREES.low): CaptureEvent => ({
  type: 'orientation',
  reading: readingAt(heading, pitch, nowMs),
});

const captures = (effects: readonly CaptureEffect[]): CapturedPhoto[] =>
  effects.flatMap((effect) => (effect.type === 'capture' ? [effect.photo] : []));

// Photo-count mode, one good frame per shutter rest: every frame is a shot until the rings are full
const shootPhotoCount = (session: CaptureSession, count: number, startMs = 0): Run =>
  run(
    session,
    Array.from({ length: count }, (_, step) => frame(startMs + step * 1200)),
  );

// Sector mode: walk the low ring 15° per second with a good frame at each step
const walkLowRing = (session: CaptureSession, sectors: number): Run =>
  run(
    session,
    Array.from({ length: sectors }, (_, step) => [orientation(step * 15 + 1, (step + 1) * 1000), frame((step + 1) * 1000)]).flat(),
  );

const photoAt = (index: number, ring: CapturedPhoto['ring'], sector: number | null): CapturedPhoto => ({
  index,
  ring,
  sector,
  headingDegrees: sector === null ? null : sector * 15,
  capturedAtMs: index,
});

const withPhotos = (session: CaptureSession, photos: CapturedPhoto[]): CaptureSession => ({ ...session, photos });

const photoCountPhotos = (low: number, mid: number, top: number): CapturedPhoto[] => {
  const rings = [...Array<'low'>(low).fill('low'), ...Array<'mid'>(mid).fill('mid'), ...Array<'top'>(top).fill('top')];
  return rings.map((ring, index) => photoAt(index, ring, null));
};

describe('opening the camera', () => {
  it('asks for permissions, then captures in sector mode once motion is granted', () => {
    const opened = transition(createCaptureSession(SCAN_UUID, 0), { type: 'open' });
    const started = transition(opened.session, { type: 'permissions_resolved', camera: 'granted', motion: 'granted', nowMs: 0 });

    expect(opened.effects).toEqual([{ type: 'request_permissions' }]);
    expect(started.session.status).toBe('capturing');
    expect(started.session.tracker.mode).toBe('waiting');
  });

  it('stays on the permission step with a notice when the camera is denied', () => {
    const { session } = run(createCaptureSession(SCAN_UUID, 0), [
      { type: 'open' },
      { type: 'permissions_resolved', camera: 'denied', motion: 'granted', nowMs: 0 },
    ]);

    expect(session).toMatchObject({ status: 'permission', notice: 'camera_denied' });
  });

  it('falls back to photo-count mode with a notice when motion is denied', () => {
    expect(startCapture('denied')).toMatchObject({ tracker: { mode: 'photo_count' }, notice: 'sensor_denied' });
  });
});

describe('auto-capture shutter rest', () => {
  it('needs 350 ms between shots in sector mode', () => {
    const session = { ...startCapture('granted'), tracker: { ...startCapture('granted').tracker, mode: 'sectors' as const } };

    expect(shouldCapture(session, false, true, 349)).toBe(false);
    expect(shouldCapture(session, false, true, 350)).toBe(true);
    expect(shouldCapture(session, true, true, 350)).toBe(false);
    expect(shouldCapture(session, false, false, 350)).toBe(false);
  });

  it('never fires twice for two frames 16 ms apart, even in a new sector', () => {
    const { effects } = run(startCapture('granted'), [
      orientation(1, 100),
      frame(100),
      // The phone is already in the next sector (the sensor clock is its own), but the shutter has not rested
      orientation(16, 1100),
      frame(116),
      frame(449),
      frame(450),
    ]);

    expect(captures(effects).map(({ sector }) => sector)).toEqual([0, 1]);
  });

  it('rests 1.2 s between shots in photo-count mode', () => {
    const { effects } = run(startCapture('denied'), [frame(0), frame(350), frame(1199), frame(1200)]);

    expect(captures(effects)).toHaveLength(2);
  });

  it('waits for the mode to be known before shooting', () => {
    const { effects } = run(startCapture('granted'), [frame(100)]);

    expect(captures(effects)).toHaveLength(0);
  });
});

describe('sector coverage', () => {
  it('fills the sector the phone points at and skips a sector that already has a photo', () => {
    const { session, effects } = run(startCapture('granted'), [orientation(1, 100), frame(100), orientation(5, 600), frame(600)]);

    expect(captures(effects)).toHaveLength(1);
    expect(getRingCoverage(session, 'low').filledSectors[0]).toBe(true);
  });

  it('completes the low ring after 24 sectors with one vibration and moves on to mid', () => {
    const { session, effects } = walkLowRing(startCapture('granted'), 24);

    expect(captures(effects)).toHaveLength(24);
    expect(getRingCoverage(session, 'low').isComplete).toBe(true);
    expect(effects.filter(({ type }) => type === 'vibrate')).toEqual([{ type: 'vibrate', durationMs: 30 }]);
    expect(session.ring).toBe('mid');
  });

  it('blocks auto-capture while the phone is held at another ring height', () => {
    const { session, effects } = run(startCapture('granted'), [
      orientation(1, 100, RING_PITCH_DEGREES.mid),
      frame(100),
      frame(5000),
    ]);

    expect(session.hint).toBe('tilted');
    expect(captures(effects)).toHaveLength(0);
  });
});

describe('undo', () => {
  it('removes the last photo, un-fills its sector and deletes it from the store', () => {
    const shot = run(startCapture('granted'), [orientation(1, 100), frame(100)]);
    const undone = transition(shot.session, { type: 'undo' });

    expect(getRingCoverage(shot.session, 'low').filledSectors[0]).toBe(true);
    expect(undone.session.photos).toHaveLength(0);
    expect(getRingCoverage(undone.session, 'low').filledSectors[0]).toBe(false);
    expect(undone.effects).toEqual([{ type: 'delete_photo', index: 0 }]);
  });

  it('returns to the ring of the undone photo, re-opening a ring it had completed', () => {
    const walked = walkLowRing(startCapture('granted'), 24);
    const undone = transition(walked.session, { type: 'undo' });

    expect(walked.session.ring).toBe('mid');
    expect(undone.session.ring).toBe('low');
    expect(getRingCoverage(undone.session, 'low').isComplete).toBe(false);
  });

  it('lets the sector be shot again right away', () => {
    const shot = run(startCapture('granted'), [orientation(1, 100), frame(100)]);
    const { effects } = run(shot.session, [{ type: 'undo' }, frame(116)]);

    expect(captures(effects)).toHaveLength(1);
  });

  it('refuses to undo a photo the server already has', () => {
    const shot = run(startCapture('granted'), [orientation(1, 100), frame(100)]);
    const uploaded = { ...shot.session, uploadedIndexes: [0] };

    expect(transition(uploaded, { type: 'undo' })).toEqual({ session: uploaded, effects: [] });
  });

  it('reuses the lowest free index after an undo', () => {
    const { effects } = run(startCapture('denied'), [frame(0), frame(1200), { type: 'undo' }, frame(2400)]);

    expect(captures(effects).map(({ index }) => index)).toEqual([0, 1, 1]);
  });
});

describe('photo-count mode', () => {
  it('completes every ring by count (24 / 24 / 16) and can then finish', () => {
    const { session, effects } = shootPhotoCount(startCapture('denied'), 70);

    expect(captures(effects)).toHaveLength(64);
    expect(effects.filter(({ type }) => type === 'vibrate')).toHaveLength(3);
    expect(canFinish(session)).toBe(true);
    expect(getOverallCoverage(session)).toBe(100);
  });
});

describe('photo limits and finishing', () => {
  it(`refuses to finish below ${MIN_SCAN_PHOTOS} photos and says the ring is incomplete`, () => {
    const { session } = shootPhotoCount(startCapture('denied'), 19);
    const finished = transition(session, { type: 'finish' });

    expect(finished.session).toMatchObject({ status: 'capturing', notice: 'ring_incomplete' });
    expect(finished.effects).toEqual([]);
  });

  it('refuses to finish with an incomplete ring even past 20 photos', () => {
    const { session } = shootPhotoCount(startCapture('denied'), 40);

    expect(session.photos).toHaveLength(40);
    expect(transition(session, { type: 'finish' }).session.status).toBe('capturing');
  });

  it('finishes into review, releasing the camera and starting the upload', () => {
    const { session } = shootPhotoCount(startCapture('denied'), 64);
    const finished = transition(session, { type: 'finish' });

    expect(finished.session.status).toBe('review');
    expect(finished.effects).toEqual([{ type: 'release_camera' }, { type: 'start_upload' }]);
  });

  it.each([
    [photoCountPhotos(24, 24, 16), true],
    [photoCountPhotos(24, 24, 15), false],
    [photoCountPhotos(MAX_SCAN_PHOTOS, 0, 0), true],
    [photoCountPhotos(MAX_SCAN_PHOTOS - 1, 0, 0), false],
  ])('canFinish with %# photos-set is %s', (photos, expected) => {
    const session = withPhotos({ ...startCapture('denied') }, photos);

    expect(canFinish(session)).toBe(expected);
  });

  it(`caps manual shots at ${MAX_SCAN_PHOTOS}`, () => {
    // Every manual shot lands in the same sector, so the ring never completes and only the cap stops it
    const shots = Array.from({ length: MAX_SCAN_PHOTOS + 5 }, (_, step): CaptureEvent => ({ type: 'manual_capture', nowMs: 1000 + step * 400 }));
    const { session, effects } = run(startCapture('granted'), [orientation(1, 100), ...shots]);

    expect(captures(effects)).toHaveLength(MAX_SCAN_PHOTOS);
    expect(session.notice).toBe('max_photos');
    expect(getRingCoverage(session, 'low').isComplete).toBe(false);
    expect(canFinish(session)).toBe(true);
  });

  it(`caps auto shots at ${MAX_SCAN_PHOTOS}`, () => {
    // The mid ring stays incomplete, so only the cap can stop auto-capture
    const almostFull = { ...withPhotos(startCapture('denied'), photoCountPhotos(MAX_SCAN_PHOTOS - 10, 9, 0)), ring: 'mid' as const };
    const { effects, session } = run(almostFull, [frame(0), frame(1200), frame(2400)]);

    expect(captures(effects)).toHaveLength(1);
    expect(session.photos).toHaveLength(MAX_SCAN_PHOTOS);
  });

  it('lets the manual shutter skip the sector rule but not a useless frame', () => {
    const { effects } = run(startCapture('granted'), [
      orientation(1, 100),
      frame(100),
      { type: 'manual_capture', nowMs: 500 },
      frame(900, DARK_METRICS),
      { type: 'manual_capture', nowMs: 1300 },
    ]);

    expect(captures(effects)).toHaveLength(2);
  });
});

describe('exit and restore', () => {
  it('keeps every photo on exit and only releases the camera', () => {
    const { session } = shootPhotoCount(startCapture('denied'), 5);
    const exited = transition(session, { type: 'exit' });

    expect(exited.session.status).toBe('idle');
    expect(exited.session.photos).toHaveLength(5);
    expect(exited.effects).toEqual([{ type: 'release_camera' }]);
  });

  it('rebuilds the photos, the uploaded indexes and the coverage after a reload', () => {
    const stored: RestoredPhoto[] = Array.from({ length: 24 }, (_, sector) => ({
      index: sector,
      ring: 'low',
      sector,
      headingDegrees: sector * 15,
      uploaded: sector < 10,
      createdAt: 1000 + sector,
    }));

    const restored = restoreSession(SCAN_UUID, stored, 5000);

    expect(restored.status).toBe('idle');
    expect(restored.photos).toHaveLength(24);
    expect(restored.uploadedIndexes).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(restored.ring).toBe('mid');
    expect(restored.tracker.mode).toBe('waiting');
  });

  it('keeps a session restored from photo-count photos in photo-count mode, even with motion granted', () => {
    const stored: RestoredPhoto[] = [{ index: 0, ring: 'low', sector: null, headingDegrees: null, uploaded: false, createdAt: 1 }];
    const restored = restoreSession(SCAN_UUID, stored, 0);
    const { session } = run(restored, [{ type: 'open' }, { type: 'permissions_resolved', camera: 'granted', motion: 'granted', nowMs: 10 }]);

    expect(restored.tracker).toMatchObject({ mode: 'photo_count', fallbackReason: 'restored' });
    expect(session.tracker.mode).toBe('photo_count');
    expect(session.photos).toHaveLength(1);
  });
});

describe('upload and submit', () => {
  const reviewWith = (uploadedIndexes: number[]): CaptureSession => {
    const { session } = shootPhotoCount(startCapture('denied'), 64);
    return { ...transition(session, { type: 'finish' }).session, uploadedIndexes };
  };
  const allIndexes = Array.from({ length: 64 }, (_, index) => index);

  it('waits for every photo before submitting', () => {
    const created = transition(reviewWith(allIndexes.slice(0, 63)), { type: 'create_model' });
    const lastUpload = transition(created.session, { type: 'photo_uploaded', index: 63 });

    expect(created.session.status).toBe('uploading');
    expect(created.effects).toEqual([{ type: 'start_upload' }]);
    expect(lastUpload.effects).toEqual([{ type: 'submit', coverage: 100 }]);
  });

  it('submits right away when everything is already uploaded', () => {
    expect(transition(reviewWith(allIndexes), { type: 'create_model' }).effects).toEqual([{ type: 'submit', coverage: 100 }]);
  });

  it('ignores a duplicate or unknown upload notice', () => {
    const uploading = transition(reviewWith(allIndexes.slice(0, 62)), { type: 'create_model' }).session;

    expect(transition(uploading, { type: 'photo_uploaded', index: 0 }).effects).toEqual([]);
    expect(transition(uploading, { type: 'photo_uploaded', index: 999 }).effects).toEqual([]);
  });

  it('sends the owner to login when the upload stops as unauthorized', () => {
    const uploading = transition(reviewWith([]), { type: 'create_model' }).session;
    const stopped = transition(uploading, { type: 'upload_stopped', reason: 'unauthorized' });

    expect(stopped.session).toMatchObject({ status: 'review', notice: 'session_expired' });
    expect(stopped.effects).toEqual([{ type: 'go_to_login' }]);
  });

  it('clears the store once submitted', () => {
    const uploading = transition(reviewWith(allIndexes), { type: 'create_model' }).session;

    expect(transition(uploading, { type: 'submitted' })).toMatchObject({ session: { status: 'submitted' }, effects: [{ type: 'clear_store' }] });
  });

  it('pauses the capture when the phone storage is full', () => {
    const { session } = shootPhotoCount(startCapture('denied'), 3);
    const discarded = transition(session, { type: 'photo_discarded', index: 2, reason: 'storage_full' });

    expect(discarded.session).toMatchObject({ status: 'paused', notice: 'storage_full' });
    expect(discarded.session.photos).toHaveLength(2);
  });

  it('counts a blurry discard and deletes it from the store', () => {
    const { session } = shootPhotoCount(startCapture('denied'), 3);
    const discarded = transition(session, { type: 'photo_discarded', index: 1, reason: 'blurry' });

    expect(discarded.session.discardedCount).toBe(1);
    expect(discarded.effects).toEqual([{ type: 'delete_photo', index: 1 }]);
  });
});

describe('soft framing hints (a patterned table must not block auto-capture)', () => {
  const GRACE = SOFT_HINT_GRACE_MS;

  it(`holds an off-center frame back until the same hint has lasted ${GRACE} ms, then shoots with the hint still shown`, () => {
    const { session, effects } = run(startCapture('denied'), [frame(0, OFF_CENTER_METRICS), frame(GRACE - 1, OFF_CENTER_METRICS)]);
    const settled = transition(session, frame(GRACE, OFF_CENTER_METRICS));

    expect(captures(effects)).toHaveLength(0);
    expect(session.hint).toBe('off_center');
    expect(captures(settled.effects)).toHaveLength(1);
    expect(settled.session.hint).toBe('off_center');
  });

  it('keeps shooting while the soft hint stays', () => {
    const frames = Array.from({ length: 6 }, (_, step) => frame(step * 1200, TOO_CLOSE_METRICS));
    const { effects } = run(startCapture('denied'), frames);

    // 0, 1200, 2400: grace; 3600, 4800, 6000: shots
    expect(captures(effects)).toHaveLength(3);
  });

  it('applies to too_close too: the patterned-table case', () => {
    const { effects } = run(startCapture('denied'), [frame(0, TOO_CLOSE_METRICS), frame(GRACE, TOO_CLOSE_METRICS)]);

    expect(captures(effects)).toHaveLength(1);
  });

  it('restarts the grace period when the soft hint changes', () => {
    const { effects } = run(startCapture('denied'), [
      frame(0, OFF_CENTER_METRICS),
      frame(2000, TOO_CLOSE_METRICS),
      frame(GRACE, TOO_CLOSE_METRICS),
      frame(2000 + GRACE, TOO_CLOSE_METRICS),
    ]);

    expect(captures(effects).map(({ capturedAtMs }) => capturedAtMs)).toEqual([2000 + GRACE]);
  });

  it('restarts the grace period after a blocking hint', () => {
    const { effects } = run(startCapture('denied'), [
      frame(0, OFF_CENTER_METRICS),
      frame(2000, DARK_METRICS),
      frame(2500, OFF_CENTER_METRICS),
      frame(GRACE + 100, OFF_CENTER_METRICS),
      frame(2500 + GRACE, OFF_CENTER_METRICS),
    ]);

    expect(captures(effects).map(({ capturedAtMs }) => capturedAtMs)).toEqual([2500 + GRACE]);
  });

  it('restarts the grace period after a pause', () => {
    const { effects } = run(startCapture('denied'), [
      frame(0, OFF_CENTER_METRICS),
      { type: 'pause' },
      { type: 'resume' },
      frame(10_000, OFF_CENTER_METRICS),
      frame(10_000 + GRACE, OFF_CENTER_METRICS),
    ]);

    expect(captures(effects).map(({ capturedAtMs }) => capturedAtMs)).toEqual([10_000 + GRACE]);
  });

  it.each([
    ['too_dark', DARK_METRICS],
    ['too_bright', { ...GOOD_METRICS, brightness: 240 }],
    ['blurry', BLURRY_METRICS],
  ] as const)('never lets %s through, however long it lasts', (hint, metrics) => {
    const frames = Array.from({ length: 10 }, (_, step) => frame(step * 1200, metrics));
    const { session, effects } = run(startCapture('denied'), frames);

    expect(session.hint).toBe(hint);
    expect(captures(effects)).toHaveLength(0);
  });

  it('never lets tilted through, even on an off-center frame', () => {
    const events = Array.from({ length: 8 }, (_, step) => [
      orientation(1, step * 1000 + 100, RING_PITCH_DEGREES.mid),
      frame(step * 1000 + 100, OFF_CENTER_METRICS),
    ]).flat();
    const { session, effects } = run(startCapture('granted'), events);

    expect(session.hint).toBe('tilted');
    expect(captures(effects)).toHaveLength(0);
  });

  it('still respects the sector rule after the grace period', () => {
    const { effects } = run(startCapture('granted'), [
      orientation(1, 100),
      frame(100, OFF_CENTER_METRICS),
      frame(100 + GRACE, OFF_CENTER_METRICS),
      frame(600 + GRACE, OFF_CENTER_METRICS),
    ]);

    expect(captures(effects)).toHaveLength(1);
  });
});
