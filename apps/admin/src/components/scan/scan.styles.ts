// Classes shared by the scan screens (mockup escaneo-3d.html: phone screens 2, 3, 5, 6, 7 and the camera 4A)

// A full-height app screen with the panel background; the content column stays phone-sized on wide screens
export const SCAN_SCREEN_CLASSES = 'min-h-dvh bg-background';

export const SCAN_BODY_CLASSES =
  'mx-auto grid w-full max-w-lg gap-3 px-4 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]';

export const SCAN_CARD_CLASSES = 'rounded-2xl border border-border bg-surface p-3.5';

export const SCAN_SOFT_TEXT_CLASSES = 'text-[12.5px] leading-snug text-muted';

// The mockup's .btn: 48px tall, 12px radius, bold, full width
export const SCAN_BUTTON_CLASSES = 'min-h-12 w-full rounded-xl font-bold';

export const SCAN_GHOST_BUTTON_CLASSES =
  'min-h-12 w-full rounded-xl border-transparent! bg-transparent! font-bold text-muted! hover:bg-surface-2!';

export const SCAN_PILL_CLASSES = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold';

// The mockup's .tip: 40px icon square + title and body
export const SCAN_TIP_ROW_CLASSES = 'grid grid-cols-[40px_1fr] items-start gap-3 border-t border-border py-2.5 first:border-t-0';

export const SCAN_TIP_ICON_CLASSES = 'grid size-10 place-items-center rounded-xl bg-primary-soft font-extrabold text-primary';

// Camera (4A): dark translucent controls that stay legible over any video, in full sunlight
export const CAMERA_ROUND_BUTTON_CLASSES =
  'grid size-11 cursor-pointer place-items-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:bg-white aria-pressed:text-black';

export const CAMERA_CHIP_CLASSES =
  'flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-3 py-[7px] text-[13px] font-bold text-white backdrop-blur-md';

export const SCAN_BACK_BUTTON_CLASSES =
  'grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-foreground hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export const SCAN_DIALOG_CLASSES =
  'm-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-6 text-foreground shadow-lg backdrop:bg-foreground/50';

