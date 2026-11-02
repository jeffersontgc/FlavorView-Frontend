import type { CaptureSession } from '../capture/capture-session-types';
import { computeReticleBox, getOutlineTransform, mapEllipseToScreen, type ReticleBox, type Size } from './reticle-layout';

// The guide ellipse, the outline that follows the detected plate, and the flash on every photo. Browser only

// How long the guide and the counter stay lit after a shot (the fade itself is CSS, off with reduced motion)
const SHOT_FLASH_MS = 180;

export type ReticleView = {
  // Lays the guide (and the outline's base box) on the area the quality check looks at
  place: () => void;
  render: (session: CaptureSession) => void;
  flashShot: () => void;
  destroy: () => void;
};

type ReticleParts = { root: HTMLElement; video: HTMLVideoElement; reticle: HTMLElement; guide: Element; plate: HTMLElement };

const toPixels = (value: number): string => `${value}px`;

const applyBox = (element: HTMLElement, box: ReticleBox): void => {
  Object.assign(element.style, {
    left: toPixels(box.centerX),
    top: toPixels(box.centerY),
    width: toPixels(box.width),
    height: toPixels(box.height),
  });
};

const getVideoSize = (video: HTMLVideoElement): Size => ({ width: video.videoWidth, height: video.videoHeight });

const getContainerSize = (root: HTMLElement): Size => ({ width: root.clientWidth, height: root.clientHeight });

export const createReticleView = (parts: ReticleParts): ReticleView => {
  let guideBox: ReticleBox | null = null;
  let flashTimer = 0;

  const hidePlate = (): void => {
    parts.plate.removeAttribute('data-visible');
    parts.guide.removeAttribute('data-plate');
  };

  const showPlate = (box: ReticleBox, from: ReticleBox): void => {
    const { translateX, translateY, scaleX, scaleY } = getOutlineTransform(from, box);
    parts.plate.style.transform = `translate(${toPixels(translateX)}, ${toPixels(translateY)}) scale(${scaleX}, ${scaleY})`;
    parts.plate.setAttribute('data-visible', '');
    parts.guide.setAttribute('data-plate', '');
  };

  return {
    place: () => {
      guideBox = computeReticleBox(getVideoSize(parts.video), getContainerSize(parts.root));
      if (!guideBox) return;
      applyBox(parts.reticle, guideBox);
      applyBox(parts.plate, guideBox);
    },
    render: (session) => {
      const { plate } = session;
      if (!guideBox || !plate?.isConfident || session.status !== 'capturing') return hidePlate();
      const box = mapEllipseToScreen(getVideoSize(parts.video), getContainerSize(parts.root), plate);
      if (box) showPlate(box, guideBox);
      else hidePlate();
    },
    flashShot: () => {
      window.clearTimeout(flashTimer);
      parts.root.setAttribute('data-shot', '');
      flashTimer = window.setTimeout(() => parts.root.removeAttribute('data-shot'), SHOT_FLASH_MS);
    },
    destroy: () => {
      window.clearTimeout(flashTimer);
      parts.root.removeAttribute('data-shot');
      hidePlate();
    },
  };
};
