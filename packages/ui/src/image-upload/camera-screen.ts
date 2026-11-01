import { getGuideRect, mapGuideToVideo, type GuideInsets } from './camera-frame';
import type { Rect } from './crop-math';

// In-app camera of the dish photos, loaded only when the owner taps "Tomar foto". The shutter keeps exactly what
// the 4:3 guide shows; the photo then goes through the usual crop step and upload

export type CameraOutcome = { kind: 'photo'; file: File } | { kind: 'gallery' } | { kind: 'closed' };

type CameraView = 'starting' | 'live' | 'review' | 'denied' | 'missing';

type CameraInput = {
  template: HTMLTemplateElement;
  aspectRatio: number;
  returnFocus: HTMLElement | null;
};

// Room kept free around the guide for the floating buttons (on top of the safe areas)
const GUIDE_INSETS: GuideInsets = { top: 76, right: 16, bottom: 148, left: 16 };
const CAPTURE_TYPE = 'image/jpeg';
const CAPTURE_QUALITY = 0.92;
const CAPTURE_FILE_NAME = 'camara.jpg';
const PERMISSION_ERRORS = ['NotAllowedError', 'SecurityError'];
const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 2560 },
  height: { ideal: 1920 },
};

type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean };
type TorchConstraintSet = MediaTrackConstraintSet & { torch?: boolean };

const readSafeAreaInsets = (element: HTMLElement): GuideInsets => {
  const styles = getComputedStyle(element);
  const read = (name: string) => parseFloat(styles.getPropertyValue(name)) || 0;
  return { top: read('--safe-top'), right: read('--safe-right'), bottom: read('--safe-bottom'), left: read('--safe-left') };
};

const addInsets = (first: GuideInsets, second: GuideInsets): GuideInsets => ({
  top: first.top + second.top,
  right: first.right + second.right,
  bottom: first.bottom + second.bottom,
  left: first.left + second.left,
});

const placeElement = (element: HTMLElement, rect: Rect): void => {
  Object.assign(element.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
};

const captureFrame = (video: HTMLVideoElement, area: Rect): Promise<Blob | null> => {
  const canvas = document.createElement('canvas');
  canvas.width = area.width;
  canvas.height = area.height;
  canvas.getContext('2d')?.drawImage(video, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
  return new Promise((resolve) => canvas.toBlob(resolve, CAPTURE_TYPE, CAPTURE_QUALITY));
};

export const openCamera = ({ template, aspectRatio, returnFocus }: CameraInput): Promise<CameraOutcome> =>
  new Promise((resolve) => {
    const dialog = template.content.firstElementChild?.cloneNode(true);
    if (!(dialog instanceof HTMLDialogElement)) return resolve({ kind: 'closed' });
    document.body.append(dialog);
    const video = dialog.querySelector<HTMLVideoElement>('video[data-camera-video]');
    const viewport = dialog.querySelector<HTMLElement>('[data-camera-viewport]');
    const guide = dialog.querySelector<HTMLElement>('[data-camera-guide]');
    const flash = dialog.querySelector<HTMLButtonElement>('[data-camera-flash]');
    const shutter = dialog.querySelector<HTMLButtonElement>('[data-camera-shutter]');
    const reviewImage = dialog.querySelector<HTMLImageElement>('img[data-camera-review-image]');
    if (!video || !viewport || !guide || !flash || !shutter || !reviewImage) {
      dialog.remove();
      return resolve({ kind: 'closed' });
    }

    let stream: MediaStream | undefined;
    let view: CameraView = 'starting';
    let captured: File | undefined;
    let reviewUrl: string | undefined;
    let isTorchOn = false;
    let startAttempt = 0;

    const showView = (next: CameraView): void => {
      view = next;
      dialog.dataset.view = next;
      dialog.querySelectorAll<HTMLElement>('[data-camera-view]').forEach((section) => {
        section.hidden = !section.dataset.cameraView?.split(' ').includes(next);
      });
      // The shutter only works on a live picture (not while the camera is still opening)
      shutter.disabled = next !== 'live';
      dialog.querySelector<HTMLElement>(`[data-camera-view~="${next}"] [data-camera-autofocus]`)?.focus();
    };

    const getVideoTrack = (): MediaStreamTrack | undefined => stream?.getVideoTracks()[0];

    const setTorch = async (isOn: boolean): Promise<void> => {
      const track = getVideoTrack();
      if (!track) return;
      try {
        await track.applyConstraints({ advanced: [{ torch: isOn } as TorchConstraintSet] });
        isTorchOn = isOn;
      } catch {
        isTorchOn = false;
      }
      flash.setAttribute('aria-pressed', String(isTorchOn));
    };

    // Every track stops (the light and the camera indicator go off) whenever the viewfinder is not on screen
    const stopCamera = (): void => {
      startAttempt += 1;
      if (isTorchOn) void setTorch(false);
      stream?.getTracks().forEach((track) => track.stop());
      stream = undefined;
      video.srcObject = null;
      isTorchOn = false;
      flash.setAttribute('aria-pressed', 'false');
    };

    const layoutGuide = (): void => {
      const size = { width: viewport.clientWidth, height: viewport.clientHeight };
      placeElement(guide, getGuideRect(size, aspectRatio, addInsets(GUIDE_INSETS, readSafeAreaInsets(dialog))));
    };

    const startCamera = async (): Promise<void> => {
      stopCamera();
      const attempt = startAttempt;
      showView('starting');
      try {
        const nextStream = await navigator.mediaDevices.getUserMedia({ video: VIDEO_CONSTRAINTS, audio: false });
        // Closed or hidden while the browser was asking: this stream is not wanted any more
        if (attempt !== startAttempt) return nextStream.getTracks().forEach((track) => track.stop());
        stream = nextStream;
        video.srcObject = nextStream;
        await video.play();
        const capabilities = getVideoTrack()?.getCapabilities?.() as TorchCapabilities | undefined;
        flash.hidden = !capabilities?.torch;
        showView('live');
        layoutGuide();
      } catch (error) {
        if (attempt !== startAttempt) return;
        stopCamera();
        const isDenied = error instanceof DOMException && PERMISSION_ERRORS.includes(error.name);
        showView(isDenied ? 'denied' : 'missing');
      }
    };

    const releaseReview = (): void => {
      if (reviewUrl) URL.revokeObjectURL(reviewUrl);
      reviewUrl = undefined;
      captured = undefined;
      reviewImage.removeAttribute('src');
    };

    const handleShutter = async (): Promise<void> => {
      if (view !== 'live' || video.videoWidth === 0) return;
      const viewportSize = { width: viewport.clientWidth, height: viewport.clientHeight };
      const guideRect = getGuideRect(viewportSize, aspectRatio, addInsets(GUIDE_INSETS, readSafeAreaInsets(dialog)));
      const area = mapGuideToVideo(guideRect, viewportSize, { width: video.videoWidth, height: video.videoHeight });
      const blob = await captureFrame(video, area);
      if (!blob) return;
      stopCamera();
      captured = new File([blob], CAPTURE_FILE_NAME, { type: CAPTURE_TYPE });
      reviewUrl = URL.createObjectURL(blob);
      reviewImage.src = reviewUrl;
      showView('review');
    };

    const handleVisibility = (): void => {
      if (document.visibilityState === 'hidden') {
        if (view === 'live' || view === 'starting') stopCamera();
      } else if (view === 'live' || view === 'starting') {
        void startCamera();
      }
    };

    const resizeObserver = new ResizeObserver(layoutGuide);

    const close = (outcome: CameraOutcome): void => {
      stopCamera();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      if (outcome.kind !== 'photo') releaseReview();
      else if (reviewUrl) URL.revokeObjectURL(reviewUrl);
      dialog.close();
      dialog.remove();
      returnFocus?.focus();
      resolve(outcome);
    };

    const retake = (): void => {
      releaseReview();
      void startCamera();
    };

    dialog.querySelectorAll('[data-camera-close]').forEach((button) => button.addEventListener('click', () => close({ kind: 'closed' })));
    dialog.querySelectorAll('[data-camera-gallery]').forEach((button) => button.addEventListener('click', () => close({ kind: 'gallery' })));
    dialog.querySelector('[data-camera-delete]')?.addEventListener('click', retake);
    dialog.querySelector('[data-camera-retry]')?.addEventListener('click', retake);
    dialog.querySelector('[data-camera-use]')?.addEventListener('click', () => {
      if (captured) close({ kind: 'photo', file: captured });
    });
    flash.addEventListener('click', () => void setTorch(!isTorchOn));
    shutter.addEventListener('click', () => void handleShutter());
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      close({ kind: 'closed' });
    });
    document.addEventListener('visibilitychange', handleVisibility);

    dialog.showModal();
    resizeObserver.observe(viewport);
    void startCamera();
  });
