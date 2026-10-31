// Shared by every form control so they stay visually identical
export const CONTROL_CLASSES =
  'min-h-11 w-full rounded-lg border border-input-border bg-surface px-3 text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-60';

// Text link used in pages and tables; one place so every link has the same focus ring and touch target
export const LINK_CLASSES =
  'inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

// Spinner of the button that submitted a form (the data attribute is set by the script in Button.astro), so a second click cannot send it twice
export const SUBMITTING_CLASSES =
  "data-submitting:after:size-4 data-submitting:after:animate-spin data-submitting:after:rounded-full data-submitting:after:border-2 data-submitting:after:border-current data-submitting:after:border-t-transparent data-submitting:after:content-[''] motion-reduce:data-submitting:after:animate-none";
