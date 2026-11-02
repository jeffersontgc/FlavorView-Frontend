import { canFinish } from '../capture/capture-selectors';
import { createCaptureSession, restoreSession } from '../capture/capture-session';
import type { CaptureSession } from '../capture/capture-session-types';
import { CaptureStoreError, type CaptureStore } from '../capture/capture-store';
import { SCAN_COPY, STORE_ERROR_COPY } from '../capture/scan-copy';
import type { ScanSnapshot } from '../scan-snapshot';
import { createCameraScreen, type CameraScreen } from './camera-screen';
import {
  createCaptureController,
  requestCapturePermissions,
  type CaptureController,
  type CapturePermissions,
} from './capture-controller';
import { queryPart } from './dom-parts';
import { exitImmersive } from './immersive-screen';
import { createReviewScreen, type ReviewScreen } from './review-screen';
import { discardScan, startScan, submitScan } from './scan-actions';
import { createScanDebugOverlay, isScanDebugEnabled } from './scan-debug-overlay';
import type { ScanFlowContext } from './scan-flow-context';
import { isIosDevice } from './scan-device';

// Steps 4A and 5 of the page: the camera, the permission screens, the review and the submit, plus picking up
// an unfinished scan after a reload. Browser only

export type CaptureFlow = {
  // "Abrir cámara" of a new scan: must run inside the tap
  openNewScan: () => void;
  // The dish has a scan still capturing/uploading: continue with the photos on the phone, or start over
  showResume: (scan: ScanSnapshot) => Promise<void>;
};

// IndexedDB problems have their own copy (private mode, another tab, a full phone)
export const toStartFailureMessage = (error: unknown): string =>
  error instanceof CaptureStoreError ? STORE_ERROR_COPY[error.code] : SCAN_COPY.start.failed;

const releasePermissions = (permissions: Promise<CapturePermissions>): void => {
  void permissions.then(({ camera }) => {
    if (camera.kind === 'granted') camera.stream.getTracks().forEach((track) => track.stop());
  });
  exitImmersive();
};

// iPhones first when the owner is on one; the other steps stay below for a borrowed phone
const orderPermissionSteps = (root: HTMLElement): void => {
  if (!isIosDevice()) return;
  const ios = root.querySelector('[data-permission-steps="ios"]');
  const android = root.querySelector('[data-permission-steps="android"]');
  if (ios && android) android.before(ios);
};

export const createCaptureFlow = (root: HTMLElement, context: ScanFlowContext): CaptureFlow => {
  const cameraRoot = queryPart(root, '[data-scan-view="camera"]', HTMLElement);
  const video = queryPart(cameraRoot, '[data-camera-video]', HTMLVideoElement);
  const permissionRoot = queryPart(root, '[data-scan-view="permission"]', HTMLElement);
  const resumeRoot = queryPart(root, '[data-scan-view="resume"]', HTMLElement);
  const desktopNoCamera = queryPart(root, '[data-desktop-no-camera]', HTMLElement);
  let controller: CaptureController | null = null;
  let cameraScreen: CameraScreen | null = null;
  let removeDebugOverlay: (() => void) | null = null;
  let previousStatus: CaptureSession['status'] | null = null;
  let previousNotice: CaptureSession['notice'] = null;
  let plateDiameterCm: number | null = null;
  let isOpening = false;

  const handleSubmit = async (coverage: number): Promise<void> => {
    const current = controller;
    if (!current || plateDiameterCm === null) return;
    const outcome = await submitScan(current.getSession().scanUuid, plateDiameterCm, coverage);
    if (outcome.ok) {
      current.dispatch({ type: 'submitted' });
      return context.showProcessing(outcome.scan);
    }
    current.dispatch({ type: 'submit_failed' });
    if (outcome.isUnauthorized) return context.goToLogin();
    review.showAlert(outcome.message);
  };

  const review: ReviewScreen = createReviewScreen(queryPart(root, '[data-scan-view="review"]', HTMLElement), {
    onCreate: (diameter) => {
      plateDiameterCm = diameter;
      controller?.dispatch({ type: 'create_model' });
    },
    onAddMore: (ring) => {
      controller?.open({ ring });
      context.showView('camera');
    },
    onRetryUpload: () => controller?.retryUploads(),
  });

  const showReview = async (session: CaptureSession): Promise<void> => {
    review.render(session);
    context.showView('review');
    try {
      review.showPhotos(await (await context.getStore()).listPhotos(session.scanUuid));
    } catch {
      // Thumbnails are a nicety: the review works without them
      review.showPhotos([]);
    }
  };

  const showCameraRefused = (): void => {
    if (controller?.getCameraFailure() === 'unavailable') {
      desktopNoCamera.hidden = false;
      return context.showView('desktop');
    }
    orderPermissionSteps(permissionRoot);
    context.showView('permission');
  };

  const handleStatusChange = (session: CaptureSession): void => {
    if (session.status === 'permission' && session.notice === 'camera_denied') return showCameraRefused();
    if (session.status === 'review' && previousStatus !== 'uploading') return void showReview(session);
    if (session.status === 'idle') return window.location.assign(context.bootstrap.backHref);
  };

  // Called on every frame and sensor reading: only a change of status (or a refused camera) moves screens
  const handleSessionChange = (session: CaptureSession): void => {
    if (session.status !== previousStatus || session.notice !== previousNotice) handleStatusChange(session);
    if (session.status === 'review' || session.status === 'uploading') review.render(session);
    previousStatus = session.status;
    previousNotice = session.notice;
  };

  const setUpController = (session: CaptureSession, store: CaptureStore): CaptureController => {
    removeDebugOverlay?.();
    cameraScreen?.destroy();
    controller?.destroy();
    previousStatus = session.status;
    previousNotice = session.notice;
    const next = createCaptureController(session, store, {
      video,
      onSubmit: (coverage) => void handleSubmit(coverage),
      onSessionExpired: context.goToLogin,
      onPhotoLost: () => cameraScreen?.showTransientNotice(SCAN_COPY.camera.storeFailed),
    });
    controller = next;
    cameraScreen = createCameraScreen(cameraRoot, next, () => next.dispatch({ type: 'exit' }));
    removeDebugOverlay = isScanDebugEnabled() ? createScanDebugOverlay(cameraRoot, next) : null;
    next.subscribe(handleSessionChange);
    next.subscribeUploads((event) => review.applyUploadEvent(event, next.getSession()));
    return next;
  };

  const openNewScan = (): void => {
    if (isOpening) return;
    isOpening = true;
    const permissions = requestCapturePermissions();
    context.showView('camera');
    void Promise.all([startScan(context.bootstrap.dishUuid), context.getStore()])
      .then(([outcome, store]) => {
        if (!outcome.ok) {
          releasePermissions(permissions);
          if (outcome.isUnauthorized) return context.goToLogin();
          return context.showError(outcome.message, context.startFresh);
        }
        setUpController(createCaptureSession(outcome.scan.uuid, Date.now()), store).open({ permissions });
      })
      .catch((error: unknown) => {
        releasePermissions(permissions);
        context.showError(toStartFailureMessage(error), context.startFresh);
      })
      .finally(() => {
        isOpening = false;
      });
  };

  const continueScan = (session: CaptureSession, store: CaptureStore): void => {
    // Every ring already done: straight to the review (the upload picks up where it stopped)
    if (canFinish(session)) {
      const reviewSession: CaptureSession = { ...session, status: 'review' };
      setUpController(reviewSession, store).retryUploads();
      return void showReview(reviewSession);
    }
    setUpController(session, store).open();
    context.showView('camera');
  };

  const restart = async (scan: ScanSnapshot, store: CaptureStore): Promise<void> => {
    const alert = queryPart(resumeRoot, '[data-resume-alert]', HTMLElement);
    const outcome = await discardScan(scan.uuid);
    if (!outcome.ok) {
      if (outcome.isUnauthorized) return context.goToLogin();
      alert.hidden = false;
      alert.textContent = outcome.message;
      return;
    }
    await store.clear(scan.uuid).catch(() => {
      // Orphan photos of a discarded scan: never uploaded again (the scan is gone), they only take space
    });
    context.startFresh();
  };

  const showResume = async (scan: ScanSnapshot): Promise<void> => {
    const store = await context.getStore();
    const photos = await store.listPhotos(scan.uuid);
    if (photos.length === 0 && scan.photosCount === 0) return context.startFresh();
    const continueButton = queryPart(resumeRoot, '[data-resume-continue]', HTMLButtonElement);
    const restartButton = queryPart(resumeRoot, '[data-resume-restart]', HTMLButtonElement);
    queryPart(resumeRoot, '[data-resume-message]', HTMLElement).textContent =
      photos.length > 0 ? SCAN_COPY.resume.body(photos.length) : SCAN_COPY.resume.elsewhere;
    continueButton.hidden = photos.length === 0;
    continueButton.onclick = () => continueScan(restoreSession(scan.uuid, photos, Date.now()), store);
    restartButton.onclick = () => {
      restartButton.disabled = true;
      continueButton.disabled = true;
      void restart(scan, store).finally(() => {
        restartButton.disabled = false;
        continueButton.disabled = false;
      });
    };
    context.showView('resume');
  };

  queryPart(permissionRoot, '[data-scan-retry-camera]', HTMLButtonElement).addEventListener('click', () => {
    if (!controller) return context.startFresh();
    // A second refusal leaves status and notice as they were: forget them so it shows this screen again
    previousNotice = null;
    controller.open();
    context.showView('camera');
  });

  return { openNewScan, showResume };
};

