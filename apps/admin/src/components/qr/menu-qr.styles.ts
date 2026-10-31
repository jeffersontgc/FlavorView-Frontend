// Surface while the QR is being drawn; the QR itself always sits on white so it scans
export const QR_SURFACE_CLASSES =
  'grid max-w-full place-items-center overflow-hidden rounded-lg bg-surface text-center text-sm text-muted data-[state=loading]:animate-pulse data-[state=loading]:bg-raise motion-reduce:data-[state=loading]:animate-none [&_canvas]:block [&_canvas]:max-w-full [&_canvas]:h-auto';

// Printable card (plan, option 3). It is printed on white paper, so its colors are fixed on purpose
// and do not follow the theme: border #e3e3e3, radius 18px, padding 22/22/18
export const QR_CARD_CLASSES =
  'flex w-60 max-w-full flex-col items-center gap-2.5 rounded-[18px] border border-[#e3e3e3] bg-white px-[22px] pt-[22px] pb-[18px] shadow-sm';

export const QR_NAME_CLASSES = 'm-0 font-sans text-sm font-semibold text-primary';

export const QR_CAPTION_CLASSES = 'm-0 -mt-1.5 font-sans text-xs tracking-[0.02em] text-[#8a8f98]';
