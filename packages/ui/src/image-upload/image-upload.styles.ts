// Classes of the upload component and its crop and camera screens, shared by their markup

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

// Over a photo or the dark editor: translucent dark, light icon
export const DARK_ICON_BUTTON_CLASSES = `inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-on-primary/10 text-on-primary transition-colors duration-150 hover:bg-on-primary/20 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING} focus-visible:outline-on-primary`;

export const FLOATING_ICON_BUTTON_CLASSES = `inline-grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-foreground/55 text-on-primary ring-1 ring-on-primary/25 backdrop-blur-sm transition-colors duration-150 hover:bg-foreground/70 aria-pressed:bg-on-primary aria-pressed:text-foreground ${FOCUS_RING} focus-visible:outline-on-primary`;

export const DARK_SECONDARY_BUTTON_CLASSES = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-on-primary/30 font-semibold text-on-primary transition-colors duration-150 hover:bg-on-primary/10 ${FOCUS_RING} focus-visible:outline-on-primary`;

export const PRIMARY_ACTION_CLASSES = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover ${FOCUS_RING}`;

export const FIELD_BUTTON_CLASSES = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-input-border bg-surface px-3.5 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-background ${FOCUS_RING}`;

export const FIELD_ICON_BUTTON_CLASSES = `inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-input-border bg-surface text-foreground transition-colors duration-150 hover:bg-background ${FOCUS_RING}`;
