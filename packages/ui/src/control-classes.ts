// Shared by every form control so they stay visually identical
export const CONTROL_CLASSES =
  'min-h-11 w-full rounded-lg border border-input-border bg-surface px-3 text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-60';

// Text link used in pages and tables; one place so every link has the same focus ring and touch target
export const LINK_CLASSES =
  'inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
