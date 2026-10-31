// The three panes of the studio (mockup: 1px line, 14px radius, no shadow)
export const PANE_CLASSES = 'rounded-2xl border border-border bg-surface';

export const PANE_HEADER_CLASSES = 'flex items-center justify-between gap-2 px-3.5 pt-3.5 pb-2.5';

// Quiet icon action: no border until hovered, for dense rows
export const GHOST_ICON_BUTTON_CLASSES =
  'grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-foreground active:bg-raise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

// Summary of a <details> styled as a 44px icon button
export const SUMMARY_ICON_BUTTON_CLASSES =
  'grid size-11 cursor-pointer list-none place-items-center rounded-lg border border-input-border bg-surface text-foreground transition-colors duration-150 hover:bg-background active:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden';

// Inline form opened from a header button: floats over the content instead of pushing it
export const POPOVER_PANEL_CLASSES =
  '[details:not([open])_&]:hidden absolute top-full z-20 mt-2 w-[min(20rem,calc(100vw-2rem))] space-y-4 rounded-xl border border-border bg-surface p-4 shadow-lg';

export const SOFT_TEXT_CLASSES = 'text-[13px] text-muted';

export const SECTION_TITLE_CLASSES = 'text-[12.5px] font-bold tracking-[.01em] text-muted uppercase';

// A boxed row with a switch and its explanation (availability, required option)
export const SWITCH_ROW_CLASSES = 'flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-1.5';

export const BADGE_ON_MEDIA_CLASSES = 'pointer-events-none absolute top-2 left-2 flex flex-wrap gap-1.5';
