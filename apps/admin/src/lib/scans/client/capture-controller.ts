import { transition } from '../capture/capture-session';
import type { ScanRing } from '../capture/capture-constants';
import type { CaptureEffect, CaptureEvent, CaptureSession, CapturedPhoto, PermissionResult } from '../capture/capture-session-types';
import { CaptureStoreError, requestPersistentStorage, type CaptureStore } from '../capture/capture-store';
import { evaluateQuality } from '../capture/quality-check';
import { createUploadQueue, type UploadQueue, type UploadQueueEvent } from '../capture/upload-queue';
import { attachCamera, requestCameraStream, type CameraHandle, type CameraRequest } from './camera-stream';
import { createHeldBackStore } from './held-back-store';
import { createScreenWakeLock, enterImmersive, exitImmersive } from './immersive-screen';
import { listenToOrientation, requestMotionPermission } from './motion-sensor';
import { createPhotoGrabber, startFrameSampler } from './photo-capture';
import { isLandscape, watchLandscape } from './scan-device';

// Runs the capture state machine (capture-session) against the real world: camera, motion sensor, IndexedDB,
// the upload queue and the screen. The machine decides; this module only carries out its effects. Browser only

export type CapturePermissions = { camera: CameraRequest; motion: PermissionResult };

export type CameraFailure = 'denied' | 'unavailable';

export type CaptureHooks = {
  video: HTMLVideoElement;
  // "Crear modelo 3D" once every photo is on the server; the flow calls the submit action
  onSubmit: (coverage: number) => void;
  onSessionExpired: () => void;
  // A photo could not be stored for a reason other than a full phone
  onPhotoLost: () => void;
};

export type OpenOptions = { permissions?: Promise<CapturePermissions>; ring?: ScanRing };

export type CaptureController = {
  getSession: () => CaptureSession;
  dispatch: (event: CaptureEvent) => void;
  // Opens the camera (also from review, optionally on one ring). Pass `permissions` when the tap already asked
  // for them: a new scan asks before the scan exists
  open: (options?: OpenOptions) => void;
  getCameraFailure: () => CameraFailure | null;
  getCamera: () => CameraHandle | null;
  subscribe: (listener: (session: CaptureSession) => void) => () => void;
  subscribeUploads: (listener: (event: UploadQueueEvent) => void) => () => void;
  retryUploads: () => void;
  destroy: () => void;
};

const ACTIVE_STATUSES: readonly CaptureSession['status'][] = ['permission', 'capturing', 'paused'];
const VISIBLE_STATE: DocumentVisibilityState = 'visible';

// Inside the tap: camera and motion prompts are both started before anything is awaited (iOS needs the gesture)
export const requestCapturePermissions = (): Promise<CapturePermissions> => {
  const camera = requestCameraStream();
  const motion = requestMotionPermission();
  enterImmersive();
  return Promise.all([camera, motion]).then(([cameraResult, motionResult]) => ({ camera: cameraResult, motion: motionResult }));
};

const toPermissionResult = (camera: CameraRequest): PermissionResult => (camera.kind === 'granted' ? 'granted' : 'denied');

export const createCaptureController = (
  initialSession: CaptureSession,
  store: CaptureStore,
  hooks: CaptureHooks,
): CaptureController => {
  let session = initialSession;
  let camera: CameraHandle | null = null;
  let cameraFailure: CameraFailure | null = null;
  let pendingPermissions: Promise<CapturePermissions> | null = null;
  let stopSampler: (() => void) | null = null;
  let stopOrientation: (() => void) | null = null;
  // Paused by the page itself (tab hidden, phone turned), so it resumes on its own afterwards
  let isAutoPaused = false;
  const listeners = new Set<(session: CaptureSession) => void>();
  const uploadListeners = new Set<(event: UploadQueueEvent) => void>();
  const wakeLock = createScreenWakeLock();
  const photoGrabber = createPhotoGrabber();
  const { scanUuid } = initialSession;

  const isCapturing = (): boolean => ACTIVE_STATUSES.includes(session.status);

  const queue: UploadQueue = createUploadQueue({
    scanUuid,
    store: createHeldBackStore(store, () => (isCapturing() ? (session.photos.at(-1)?.index ?? null) : null)),
  });

  const stopHardware = (): void => {
    stopSampler?.();
    stopSampler = null;
    stopOrientation?.();
    stopOrientation = null;
    camera?.stop();
    camera = null;
    photoGrabber.release();
    wakeLock.release();
    exitImmersive();
  };

  const notify = (): void => listeners.forEach((listener) => listener(session));

  const capturePhoto = async (photo: CapturedPhoto): Promise<void> => {
    try {
      const grabbed = await photoGrabber.grab(hooks.video);
      if (evaluateQuality(grabbed.metrics).hint === 'blurry') return dispatch({ type: 'photo_discarded', index: photo.index, reason: 'blurry' });
      await store.putPhoto({ scanUuid, ...photo, blob: grabbed.blob, createdAt: photo.capturedAtMs });
      // Undone while it was being saved: the delete already ran, so it is removed again here
      if (!session.photos.some(({ index, capturedAtMs }) => index === photo.index && capturedAtMs === photo.capturedAtMs)) {
        await store.deletePhoto(scanUuid, photo.index);
        return;
      }
      queue.start();
    } catch (error) {
      const isFull = error instanceof CaptureStoreError && error.code === 'quota_exceeded';
      dispatch({ type: 'photo_discarded', index: photo.index, reason: isFull ? 'storage_full' : 'failed' });
      if (!isFull) hooks.onPhotoLost();
    }
  };

  const deletePhoto = (index: number): void => {
    store.deletePhoto(scanUuid, index).catch(() => {
      // The photo stays in IndexedDB but out of the session; its index is reused (same key) by the next shot
      hooks.onPhotoLost();
    });
  };

  const startSensors = (): void => {
    stopSampler = startFrameSampler(hooks.video, (metrics, nowMs) => dispatch({ type: 'frame', metrics, nowMs }));
    stopOrientation = listenToOrientation((reading) => dispatch({ type: 'orientation', reading }));
    wakeLock.hold();
  };

  const attachStream = async (request: CameraRequest): Promise<boolean> => {
    if (request.kind !== 'granted') {
      cameraFailure = request.kind;
      return false;
    }
    try {
      camera = await attachCamera(request.stream, hooks.video);
    } catch {
      cameraFailure = 'unavailable';
      return false;
    }
    cameraFailure = null;
    camera.onEnded(() => {
      if (isCapturing()) pauseAutomatically();
    });
    startSensors();
    return true;
  };

  const applyPermissions = async (permissions: Promise<CapturePermissions>): Promise<void> => {
    const { camera: cameraRequest, motion } = await permissions;
    // The owner left while the prompt was open: never keep the camera running
    if (session.status !== 'permission') {
      if (cameraRequest.kind === 'granted') cameraRequest.stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const isAttached = await attachStream(cameraRequest);
    if (!isAttached) stopHardware();
    else void requestPersistentStorage();
    dispatch({ type: 'permissions_resolved', camera: isAttached ? 'granted' : toPermissionResult(cameraRequest), motion, nowMs: Date.now() });
    if (isAttached && isLandscape()) pauseAutomatically();
  };

  const runEffect = (effect: CaptureEffect): void => {
    switch (effect.type) {
      case 'request_permissions': {
        const permissions = pendingPermissions ?? requestCapturePermissions();
        pendingPermissions = null;
        void applyPermissions(permissions);
        return;
      }
      case 'capture':
        void capturePhoto(effect.photo);
        return;
      case 'delete_photo':
        deletePhoto(effect.index);
        return;
      case 'vibrate':
        navigator.vibrate?.(effect.durationMs);
        return;
      case 'release_camera':
        stopHardware();
        return;
      case 'start_upload':
        queue.start();
        return;
      case 'submit':
        hooks.onSubmit(effect.coverage);
        return;
      case 'clear_store':
        queue.stop();
        void store.clear(scanUuid).catch(() => {
          // Leftover photos of a submitted scan: the server already has them, they only take space
        });
        return;
      case 'go_to_login':
        hooks.onSessionExpired();
        return;
    }
  };

  const dispatch = (event: CaptureEvent): void => {
    const { session: next, effects } = transition(session, event);
    session = next;
    effects.forEach(runEffect);
    notify();
  };

  const pauseAutomatically = (): void => {
    if (session.status !== 'capturing') return;
    isAutoPaused = true;
    dispatch({ type: 'pause' });
  };

  // Back from the background: iOS may have ended the camera, so it is opened again (no prompt the second time)
  const resumeAutomatically = async (): Promise<void> => {
    if (!isAutoPaused || session.status !== 'paused' || isLandscape()) return;
    if (!camera?.isLive()) {
      stopHardware();
      const isAttached = await attachStream(await requestCameraStream());
      if (!isAttached) return notify();
    }
    isAutoPaused = false;
    dispatch({ type: 'resume' });
  };

  const handleVisibilityChange = (): void => {
    if (document.visibilityState !== VISIBLE_STATE) return pauseAutomatically();
    wakeLock.refresh();
    void resumeAutomatically();
  };

  // Leaving the page (or into the back-forward cache) never keeps the camera on; coming back reopens it
  const handlePageHide = (): void => {
    pauseAutomatically();
    stopHardware();
  };

  const stopWatchingLandscape = watchLandscape((isNowLandscape) => {
    if (isNowLandscape) pauseAutomatically();
    else void resumeAutomatically();
  });

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', handlePageHide);

  queue.subscribe((event) => {
    if (event.type === 'uploaded') dispatch({ type: 'photo_uploaded', index: event.index });
    if (event.type === 'halted') dispatch({ type: 'upload_stopped', reason: event.reason });
    uploadListeners.forEach((listener) => listener(event));
  });

  return {
    getSession: () => session,
    dispatch,
    open: ({ permissions, ring } = {}) => {
      pendingPermissions = permissions ?? null;
      isAutoPaused = false;
      // A refused camera leaves the machine waiting on the permission: ask again from there. Going through `exit`
      // would reach `idle`, which the page treats as "leave the scan" and sends the owner back to the dish
      if (session.status === 'permission') return runEffect({ type: 'request_permissions' });
      dispatch(session.status === 'review' ? { type: 'add_more', ring } : { type: 'open' });
    },
    getCameraFailure: () => cameraFailure,
    getCamera: () => camera,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    subscribeUploads: (listener) => {
      uploadListeners.add(listener);
      return () => uploadListeners.delete(listener);
    },
    retryUploads: () => queue.start(),
    destroy: () => {
      stopHardware();
      queue.stop();
      stopWatchingLandscape();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      listeners.clear();
      uploadListeners.clear();
    },
  };
};

