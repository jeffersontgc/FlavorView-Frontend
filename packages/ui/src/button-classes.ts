
// Shared by Button and LinkButton so an action looks the same whether it posts or navigates
export const BUTTON_BASE_CLASSES =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60';

export const BUTTON_VARIANT_CLASSES = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-input-border bg-surface text-foreground hover:bg-background',
  danger: 'bg-danger text-on-primary hover:opacity-90',
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANT_CLASSES;

