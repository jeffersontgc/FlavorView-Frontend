import { MIN_SCAN_PHOTOS, SCAN_RINGS, type ScanRing } from '../capture/capture-constants';
import { areAllRingsComplete, canFinish, getRingCoverages, getSessionLevel } from '../capture/capture-selectors';
import type { CaptureNotice, CaptureSession } from '../capture/capture-session-types';
import { CAPTURE_NOTICE_COPY, QUALITY_HINT_COPY, RING_DIAL_LABELS, SCAN_COPY } from '../capture/scan-copy';
import { DIAL_CIRCUMFERENCE, SCAN_DOM_IDS } from '../scan-screens';
import type { CaptureController } from './capture-controller';
import { queryPart } from './dom-parts';
import { createReticleView } from './reticle-view';

// Screen 4A, drawn from the capture session: dial, ring tabs, level, one hint at a time, the controls. Browser only

const PERCENT = 100;
// The level dot travels ±40% around the middle of its 120px track
const LEVEL_TRAVEL_PERCENT = 40;
const LEVEL_CENTER_PERCENT = 50;
// Inside this band the height is right for the ring (green); outside it is amber
const LEVEL_OK_BAND = 0.35;
const TRANSIENT_NOTICE_MS = 2600;
// Notices the camera screen does not show: a refused camera has its own screen
const HIDDEN_NOTICES: readonly CaptureNotice[] = ['camera_denied'];
const RECORDING_STATUS: CaptureSession['status'] = 'capturing';
const UNDO_STATUSES: readonly CaptureSession['status'][] = ['capturing', 'paused'];

type Tone = 'ok' | 'warn' | 'off';

type HintView = { text: string; tone: Tone };

export type CameraScreen = { render: () => void; showTransientNotice: (text: string) => void; destroy: () => void };

type CameraParts = {
  root: HTMLElement;
  video: HTMLVideoElement;
  reticle: HTMLElement;
  guide: SVGElement;
  plate: HTMLElement;
  ringTabs: HTMLElement[];
  hint: HTMLElement;
  hintLed: HTMLElement;
  hintText: HTMLElement;
  notice: HTMLElement;
  noticeText: HTMLElement;
  noticeClose: HTMLElement;
  levelDot: HTMLElement;
  dial: HTMLElement;
  dialProgress: SVGElement;
  dialPercent: HTMLElement;
  dialLabel: HTMLElement;
  torch: HTMLButtonElement;
  shutter: HTMLButtonElement;
  undo: HTMLButtonElement;
  count: HTMLElement;
  finish: HTMLButtonElement;
  starting: HTMLElement;
  exit: HTMLElement;
  help: HTMLElement;
  exitDialog: HTMLDialogElement;
  helpDialog: HTMLDialogElement;
  helpSensor: HTMLElement;
};

const readParts = (root: HTMLElement): CameraParts => ({
  root,
  video: queryPart(root, '[data-camera-video]', HTMLVideoElement),
  reticle: queryPart(root, '[data-camera-reticle]', HTMLElement),
  guide: queryPart(root, '[data-camera-guide]', SVGElement),
  plate: queryPart(root, '[data-camera-plate]', HTMLElement),
  ringTabs: [...root.querySelectorAll<HTMLElement>('[data-camera-ring]')],
  hint: queryPart(root, '[data-camera-hint]', HTMLElement),
  hintLed: queryPart(root, '[data-camera-led]', HTMLElement),
  hintText: queryPart(root, '[data-camera-hint-text]', HTMLElement),
  notice: queryPart(root, '[data-camera-notice]', HTMLElement),
  noticeText: queryPart(root, '[data-camera-notice-text]', HTMLElement),
  noticeClose: queryPart(root, '[data-camera-notice-close]', HTMLElement),
  levelDot: queryPart(root, '[data-camera-level-dot]', HTMLElement),
  dial: queryPart(root, '[data-camera-dial]', HTMLElement),
  dialProgress: queryPart(root, '[data-camera-dial-progress]', SVGElement),
  dialPercent: queryPart(root, '[data-camera-dial-percent]', HTMLElement),
  dialLabel: queryPart(root, '[data-camera-dial-label]', HTMLElement),
  torch: queryPart(root, '[data-camera-torch]', HTMLButtonElement),
  shutter: queryPart(root, '[data-camera-shutter]', HTMLButtonElement),
  undo: queryPart(root, '[data-camera-undo]', HTMLButtonElement),
  count: queryPart(root, '[data-camera-count]', HTMLElement),
  finish: queryPart(root, '[data-camera-finish]', HTMLButtonElement),
  starting: queryPart(root, '[data-camera-starting]', HTMLElement),
  exit: queryPart(root, '[data-camera-exit]', HTMLElement),
  help: queryPart(root, '[data-camera-help]', HTMLElement),
  exitDialog: queryPart(document, `#${SCAN_DOM_IDS.exitDialog}`, HTMLDialogElement),
  helpDialog: queryPart(document, `#${SCAN_DOM_IDS.helpDialog}`, HTMLDialogElement),
  helpSensor: queryPart(document, '[data-help-sensor]', HTMLElement),
});

const toPercent = (progress: number): number => Math.round(progress * PERCENT);

const getHintView = (session: CaptureSession): HintView => {
  if (session.status === 'paused') return { text: SCAN_COPY.camera.paused, tone: 'warn' };
  if (session.tracker.mode === 'waiting') return { text: SCAN_COPY.camera.waitingSensor, tone: 'warn' };
  if (areAllRingsComplete(session)) return { text: SCAN_COPY.camera.finishHint, tone: 'ok' };
  return { text: QUALITY_HINT_COPY[session.hint], tone: session.hint === 'ok' ? 'ok' : 'warn' };
};

const getLevelView = (session: CaptureSession): { topPercent: number; tone: Tone } => {
  const level = getSessionLevel(session);
  if (level === null) return { topPercent: LEVEL_CENTER_PERCENT, tone: 'off' };
  return { topPercent: LEVEL_CENTER_PERCENT + level * LEVEL_TRAVEL_PERCENT, tone: Math.abs(level) < LEVEL_OK_BAND ? 'ok' : 'warn' };
};

const canUndo = (session: CaptureSession): boolean => {
  const lastPhoto = session.photos.at(-1);
  return UNDO_STATUSES.includes(session.status) && Boolean(lastPhoto) && !session.uploadedIndexes.includes(lastPhoto?.index ?? -1);
};

const setText = (element: HTMLElement, text: string): void => {
  if (element.textContent !== text) element.textContent = text;
};

const renderRingTabs = (parts: CameraParts, session: CaptureSession): void => {
  const coverages = getRingCoverages(session);
  parts.ringTabs.forEach((tab) => {
    const ring = tab.dataset.cameraRing as ScanRing;
    tab.setAttribute('aria-pressed', String(ring === session.ring));
    tab.toggleAttribute('data-done', ring !== session.ring && coverages[ring].isComplete);
  });
};

const renderDial = (parts: CameraParts, session: CaptureSession): void => {
  const percent = toPercent(getRingCoverages(session)[session.ring].progress);
  parts.dialProgress.setAttribute('stroke-dasharray', `${(percent / PERCENT) * DIAL_CIRCUMFERENCE} ${DIAL_CIRCUMFERENCE}`);
  setText(parts.dialPercent, `${percent}%`);
  setText(parts.dialLabel, RING_DIAL_LABELS[session.ring]);
  parts.dial.setAttribute('aria-label', SCAN_COPY.camera.dialLabel(session.ring, percent));
};

const renderControls = (parts: CameraParts, session: CaptureSession, controller: CaptureController): void => {
  const isRecording = session.status === RECORDING_STATUS;
  parts.shutter.dataset.recording = String(isRecording);
  parts.shutter.setAttribute('aria-label', isRecording ? SCAN_COPY.camera.pause : SCAN_COPY.camera.resume);
  parts.undo.disabled = !canUndo(session);
  setText(parts.count, SCAN_COPY.camera.photoCount(session.photos.length));
  parts.finish.hidden = session.photos.length < MIN_SCAN_PHOTOS;
  parts.finish.toggleAttribute('data-ready', canFinish(session));
  const camera = controller.getCamera();
  parts.torch.classList.toggle('invisible', !camera?.hasTorch);
  parts.starting.hidden = Boolean(camera) && session.status !== 'permission';
};

const renderHintAndLevel = (parts: CameraParts, session: CaptureSession): void => {
  const hint = getHintView(session);
  setText(parts.hintText, hint.text);
  parts.hintLed.dataset.tone = hint.tone;
  const level = getLevelView(session);
  parts.levelDot.style.top = `${level.topPercent}%`;
  parts.levelDot.dataset.tone = level.tone;
};

export const createCameraScreen = (root: HTMLElement, controller: CaptureController, onExit: () => void): CameraScreen => {
  const parts = readParts(root);
  const reticleView = createReticleView(parts);
  let frameId = 0;
  let lastShotAtMs = controller.getSession().lastShotAtMs;
  let transientNotice: string | null = null;
  let transientTimer = 0;
  let previousDoneRings = new Set<ScanRing>();
  let isPausedByDialog = false;

  const renderNotice = (session: CaptureSession): void => {
    const notice = session.notice && !HIDDEN_NOTICES.includes(session.notice) ? CAPTURE_NOTICE_COPY[session.notice] : null;
    const text = notice ?? transientNotice;
    parts.notice.hidden = !text;
    if (text) setText(parts.noticeText, text);
  };

  const render = (): void => {
    frameId = 0;
    const session = controller.getSession();
    renderRingTabs(parts, session);
    renderDial(parts, session);
    renderHintAndLevel(parts, session);
    renderControls(parts, session, controller);
    renderNotice(session);
    reticleView.render(session);
  };

  // Orientation events arrive at 60 Hz: the screen is drawn at most once per animation frame
  const scheduleRender = (): void => {
    if (!frameId) frameId = requestAnimationFrame(render);
  };

  const showTransientNotice = (text: string): void => {
    transientNotice = text;
    window.clearTimeout(transientTimer);
    transientTimer = window.setTimeout(() => {
      transientNotice = null;
      scheduleRender();
    }, TRANSIENT_NOTICE_MS);
    scheduleRender();
  };

  // "Vuelta baja lista": announced once when a ring fills up (the vibration comes from the machine)
  const announceDoneRings = (session: CaptureSession): void => {
    const coverages = getRingCoverages(session);
    const doneRings = new Set(SCAN_RINGS.filter((ring) => coverages[ring].isComplete));
    const newlyDone = [...doneRings].find((ring) => !previousDoneRings.has(ring));
    if (newlyDone && previousDoneRings.size + 1 === doneRings.size) showTransientNotice(SCAN_COPY.camera.ringDone(newlyDone));
    previousDoneRings = doneRings;
  };

  // Every new photo (auto or manual) flashes the reticle and the counter; an undo clears lastShotAtMs
  const flashNewShot = (session: CaptureSession): void => {
    if (session.lastShotAtMs !== null && session.lastShotAtMs !== lastShotAtMs) reticleView.flashShot();
    lastShotAtMs = session.lastShotAtMs;
  };

  const placeReticle = (): void => {
    reticleView.place();
    scheduleRender();
  };

  const pauseForDialog = (): void => {
    if (controller.getSession().status !== 'capturing') return;
    isPausedByDialog = true;
    controller.dispatch({ type: 'pause' });
  };

  const resumeAfterDialog = (): void => {
    if (!isPausedByDialog) return;
    isPausedByDialog = false;
    controller.dispatch({ type: 'resume' });
  };

  const toggleTorch = async (): Promise<void> => {
    const camera = controller.getCamera();
    if (!camera?.hasTorch) return;
    const isOn = parts.torch.getAttribute('aria-pressed') !== 'true';
    if (!(await camera.setTorch(isOn))) return;
    parts.torch.setAttribute('aria-pressed', String(isOn));
    parts.torch.setAttribute('aria-label', isOn ? SCAN_COPY.camera.torchOff : SCAN_COPY.camera.torchOn);
  };

  const handleShutter = (): void => {
    const { status } = controller.getSession();
    controller.dispatch({ type: status === RECORDING_STATUS ? 'pause' : 'resume' });
  };

  const bind = (): (() => void) => {
    const unsubscribe = controller.subscribe((session) => {
      announceDoneRings(session);
      flashNewShot(session);
      scheduleRender();
    });
    const cleanups: (() => void)[] = [unsubscribe];
    const on = (target: EventTarget, type: string, listener: EventListener): void => {
      target.addEventListener(type, listener);
      cleanups.push(() => target.removeEventListener(type, listener));
    };
    parts.ringTabs.forEach((tab) =>
      on(tab, 'click', () => controller.dispatch({ type: 'select_ring', ring: tab.dataset.cameraRing as ScanRing })),
    );
    on(parts.shutter, 'click', handleShutter);
    on(parts.undo, 'click', () => controller.dispatch({ type: 'undo' }));
    on(parts.reticle, 'click', () => controller.dispatch({ type: 'manual_capture', nowMs: Date.now() }));
    on(parts.finish, 'click', () => controller.dispatch({ type: 'finish' }));
    on(parts.torch, 'click', () => void toggleTorch());
    on(parts.noticeClose, 'click', () => {
      transientNotice = null;
      controller.dispatch({ type: 'dismiss_notice' });
    });
    on(parts.exit, 'click', () => {
      pauseForDialog();
      parts.exitDialog.showModal();
    });
    on(parts.help, 'click', () => {
      pauseForDialog();
      parts.helpSensor.hidden = controller.getSession().tracker.fallbackReason !== 'sensor_denied';
      parts.helpDialog.showModal();
    });
    on(parts.exitDialog, 'click', (event) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('[data-camera-exit-confirm]')) {
        isPausedByDialog = false;
        parts.exitDialog.close();
        onExit();
      } else if (event.target.closest('[data-camera-exit-cancel]')) parts.exitDialog.close();
    });
    on(parts.helpDialog, 'click', (event) => {
      if (event.target instanceof Element && event.target.closest('[data-camera-help-close]')) parts.helpDialog.close();
    });
    on(parts.exitDialog, 'close', resumeAfterDialog);
    on(parts.helpDialog, 'close', resumeAfterDialog);
    on(parts.video, 'loadedmetadata', placeReticle);
    on(parts.video, 'playing', scheduleRender);
    on(window, 'resize', placeReticle);
    return () => cleanups.forEach((cleanup) => cleanup());
  };

  const unbind = bind();
  scheduleRender();

  return {
    render: scheduleRender,
    showTransientNotice,
    destroy: () => {
      unbind();
      reticleView.destroy();
      cancelAnimationFrame(frameId);
      window.clearTimeout(transientTimer);
    },
  };
};
