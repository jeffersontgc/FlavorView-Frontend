export const BADGE_TONE_CLASSES = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-border text-foreground',
  brand: 'bg-primary-soft text-primary',
} as const;

export const BADGE_SIZE_CLASSES = {
  sm: 'px-2.5 py-0.5 text-xs font-semibold',
  md: 'gap-1.5 px-2.5 py-1 text-xs font-bold',
} as const;

export type BadgeTone = keyof typeof BADGE_TONE_CLASSES;
export type BadgeSize = keyof typeof BADGE_SIZE_CLASSES;
