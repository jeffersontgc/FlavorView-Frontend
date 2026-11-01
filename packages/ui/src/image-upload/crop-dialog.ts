import {
  clampCropState,
  getCropRect,
  getImageTransform,
  isLowResolutionCrop,
  MAX_ZOOM,
  MIN_ZOOM,
  panCrop,
  zoomCrop,
  type CropState,
  type FramePoint,
  type Rect,
  type Size,
} from './crop-math';

// Loaded only when a photo is picked: the form pages never download it otherwise

export type CropOutcome = { kind: 'use'; crop: Rect } | { kind: 'cancel' } | { kind: 'choose-another' };

type CropDialogInput = {
  template: HTMLTemplateElement;
  imageUrl: string;
  source: Size;
  aspectRatio: number;
  target: Size;
  returnFocus: HTMLElement | null;
};

// Each key press moves the photo this share of the frame (Shift: a bigger step)
const KEY_PAN_RATIO = 0.05;
const KEY_PAN_RATIO_LARGE = 0.2;
const ZOOM_STEP = 0.25;
const WHEEL_ZOOM_SENSITIVITY = 0.0015;
const PAN_KEYS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: 1, y: 0 },
  ArrowRight: { x: -1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
};
const ZOOM_IN_KEYS = ['+', '='];
const ZOOM_OUT_KEYS = ['-', '_'];

type CropParts = {
  dialog: HTMLDialogElement;
  stage: HTMLElement;
  frame: HTMLElement;
  image: HTMLImageElement;
  zoom: HTMLInputElement;
  notice: HTMLElement;
};

const findParts = (dialog: HTMLDialogElement): CropParts | undefined => {
  const parts = {
    stage: dialog.querySelector<HTMLElement>('[data-crop-stage]'),
    frame: dialog.querySelector<HTMLElement>('[data-crop-frame]'),
    image: dialog.querySelector<HTMLImageElement>('img[data-crop-image]'),
    zoom: dialog.querySelector<HTMLInputElement>('input[data-crop-zoom]'),
    notice: dialog.querySelector<HTMLElement>('[data-crop-notice]'),
  };
  if (Object.values(parts).some((part) => part === null)) return undefined;
  return { dialog, ...(parts as { [Key in keyof typeof parts]: NonNullable<(typeof parts)[Key]> }) };
};

const getDistance = (first: PointerEvent, second: PointerEvent): number =>
  Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);

export const runCropDialog = ({ template, imageUrl, source, aspectRatio, target, returnFocus }: CropDialogInput): Promise<CropOutcome> =>
  new Promise((resolve) => {
    const dialog = template.content.firstElementChild?.cloneNode(true);
    if (!(dialog instanceof HTMLDialogElement)) return resolve({ kind: 'cancel' });
    document.body.append(dialog);
    const parts = findParts(dialog);
    if (!parts) {
      dialog.remove();
      return resolve({ kind: 'cancel' });
    }
    const { stage, frame, image, zoom, notice } = parts;
    let state: CropState = clampCropState(source, aspectRatio, { centerX: source.width / 2, centerY: source.height / 2, zoom: MIN_ZOOM });
    const pointers = new Map<number, PointerEvent>();

    const render = (): void => {
      const frameWidth = frame.clientWidth;
      if (frameWidth === 0) return;
      const rect = getCropRect(source, aspectRatio, state);
      const { scale, translateX, translateY } = getImageTransform(rect, frameWidth);
      image.style.width = `${source.width * scale}px`;
      image.style.height = `${source.height * scale}px`;
      image.style.transform = `translate3d(${translateX}px, ${translateY}px, 0)`;
      zoom.value = String(state.zoom);
      zoom.setAttribute('aria-valuetext', `${Math.round(state.zoom * 100)} %`);
      notice.hidden = !isLowResolutionCrop(rect, target);
    };

    // The frame keeps the target shape and fills the stage as much as it can
    const fitFrame = (): void => {
      const styles = getComputedStyle(stage);
      const availableWidth = stage.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
      const availableHeight = stage.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom);
      const width = Math.max(Math.min(availableWidth, availableHeight * aspectRatio), 0);
      frame.style.width = `${width}px`;
      frame.style.height = `${width / aspectRatio}px`;
      render();
    };

    const update = (next: CropState): void => {
      state = next;
      render();
    };

    const toFramePoint = (clientX: number, clientY: number): FramePoint => {
      const bounds = frame.getBoundingClientRect();
      return { x: (clientX - bounds.left) / bounds.width, y: (clientY - bounds.top) / bounds.height };
    };

    const zoomTo = (nextZoom: number, focus?: FramePoint): void => update(zoomCrop(source, aspectRatio, state, nextZoom, focus));

    const handlePointerMove = (event: PointerEvent): void => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const other = [...pointers.values()].find((pointer) => pointer.pointerId !== event.pointerId);
      if (other) {
        // Pinch: the distance change zooms around the fingers' midpoint
        const ratio = getDistance(event, other) / Math.max(getDistance(previous, other), 1);
        const midpoint = toFramePoint((event.clientX + other.clientX) / 2, (event.clientY + other.clientY) / 2);
        state = zoomCrop(source, aspectRatio, state, state.zoom * ratio, midpoint);
        update(panCrop(source, aspectRatio, state, { x: (event.clientX - previous.clientX) / 2, y: (event.clientY - previous.clientY) / 2 }, frame.clientWidth));
      } else {
        update(panCrop(source, aspectRatio, state, { x: event.clientX - previous.clientX, y: event.clientY - previous.clientY }, frame.clientWidth));
      }
      pointers.set(event.pointerId, event);
    };

    const releasePointer = (event: PointerEvent): void => {
      pointers.delete(event.pointerId);
      if (pointers.size === 0) frame.removeAttribute('data-dragging');
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      const direction = PAN_KEYS[event.key];
      if (direction) {
        event.preventDefault();
        const step = frame.clientWidth * (event.shiftKey ? KEY_PAN_RATIO_LARGE : KEY_PAN_RATIO);
        update(panCrop(source, aspectRatio, state, { x: direction.x * step, y: direction.y * step }, frame.clientWidth));
      } else if (ZOOM_IN_KEYS.includes(event.key)) {
        event.preventDefault();
        zoomTo(state.zoom + ZOOM_STEP);
      } else if (ZOOM_OUT_KEYS.includes(event.key)) {
        event.preventDefault();
        zoomTo(state.zoom - ZOOM_STEP);
      }
    };

    const resizeObserver = new ResizeObserver(fitFrame);

    const close = (outcome: CropOutcome): void => {
      resizeObserver.disconnect();
      dialog.close();
      dialog.remove();
      returnFocus?.focus();
      resolve(outcome);
    };

    frame.addEventListener('pointerdown', (event) => {
      frame.setPointerCapture(event.pointerId);
      frame.setAttribute('data-dragging', '');
      pointers.set(event.pointerId, event);
    });
    frame.addEventListener('pointermove', handlePointerMove);
    frame.addEventListener('pointerup', releasePointer);
    frame.addEventListener('pointercancel', releasePointer);
    frame.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        zoomTo(state.zoom * (1 - event.deltaY * WHEEL_ZOOM_SENSITIVITY), toFramePoint(event.clientX, event.clientY));
      },
      { passive: false },
    );
    frame.addEventListener('keydown', handleKeyDown);
    zoom.min = String(MIN_ZOOM);
    zoom.max = String(MAX_ZOOM);
    zoom.addEventListener('input', () => zoomTo(Number(zoom.value)));
    dialog.querySelector('[data-crop-zoom-in]')?.addEventListener('click', () => zoomTo(state.zoom + ZOOM_STEP));
    dialog.querySelector('[data-crop-zoom-out]')?.addEventListener('click', () => zoomTo(state.zoom - ZOOM_STEP));
    dialog.querySelector('[data-crop-center]')?.addEventListener('click', () =>
      update(clampCropState(source, aspectRatio, { centerX: source.width / 2, centerY: source.height / 2, zoom: state.zoom })),
    );
    dialog.querySelectorAll('[data-crop-cancel]').forEach((button) => button.addEventListener('click', () => close({ kind: 'cancel' })));
    dialog.querySelector('[data-crop-choose-another]')?.addEventListener('click', () => close({ kind: 'choose-another' }));
    dialog.querySelector('[data-crop-use]')?.addEventListener('click', () =>
      close({ kind: 'use', crop: getCropRect(source, aspectRatio, state) }),
    );
    // Escape
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      close({ kind: 'cancel' });
    });

    image.src = imageUrl;
    dialog.showModal();
    resizeObserver.observe(stage);
    fitFrame();
    frame.focus();
  });
