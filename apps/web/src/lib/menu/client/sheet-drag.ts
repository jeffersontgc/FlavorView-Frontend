// Swipe down on the sheet's grab area: the panel follows the finger, and on release it closes when dragged far or
// fast enough; otherwise it springs back (the CSS transition returns it to its place).
const DRAGGING_ATTRIBUTE = 'data-dragging';
// Released below this distance the panel springs back, unless it was flicked
const DISMISS_DISTANCE_PX = 110;
// A quick flick (px per ms) closes it from a shorter drag
const FLICK_VELOCITY = 0.5;
const FLICK_MIN_DISTANCE_PX = 24;

type SheetDragParts = {
  handle: HTMLElement;
  // Carries data-dragging, which turns the panel's transition off while the finger moves
  sheet: HTMLElement;
  panel: HTMLElement;
  onDismiss: () => void;
};

export const attachSheetDrag = ({ handle, sheet, panel, onDismiss }: SheetDragParts): void => {
  let activePointerId: number | null = null;
  let startY = 0;
  let lastY = 0;
  let lastTime = 0;
  let velocity = 0;

  const handlePointerDown = (event: PointerEvent): void => {
    if (!event.isPrimary || event.button !== 0) return;
    activePointerId = event.pointerId;
    startY = event.clientY;
    lastY = event.clientY;
    lastTime = event.timeStamp;
    velocity = 0;
    handle.setPointerCapture(event.pointerId);
    sheet.setAttribute(DRAGGING_ATTRIBUTE, '');
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== activePointerId) return;
    const elapsed = event.timeStamp - lastTime;
    if (elapsed > 0) velocity = (event.clientY - lastY) / elapsed;
    lastY = event.clientY;
    lastTime = event.timeStamp;
    panel.style.transform = `translateY(${Math.max(0, event.clientY - startY)}px)`;
  };

  const handlePointerEnd = (event: PointerEvent): void => {
    if (event.pointerId !== activePointerId) return;
    activePointerId = null;
    const distance = Math.max(0, event.clientY - startY);
    const isFlick = velocity >= FLICK_VELOCITY && distance >= FLICK_MIN_DISTANCE_PX;
    // Both changes land in the same frame, so the panel transitions from where the finger left it
    sheet.removeAttribute(DRAGGING_ATTRIBUTE);
    panel.style.removeProperty('transform');
    if (event.type === 'pointerup' && (distance >= DISMISS_DISTANCE_PX || isFlick)) onDismiss();
  };

  handle.addEventListener('pointerdown', handlePointerDown);
  handle.addEventListener('pointermove', handlePointerMove);
  handle.addEventListener('pointerup', handlePointerEnd);
  handle.addEventListener('pointercancel', handlePointerEnd);
};
