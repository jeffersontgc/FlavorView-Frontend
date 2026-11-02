// Look of the corner menus (language, currency). `tone` is the tone of the cover they sit on:
// 'light' cover -> white pill with ink text; 'dark' cover -> dark glass pill with white text
export type CornerTone = 'light' | 'dark';

// Compact pill (28 px); the invisible ::after grows the touch target to 44 px
export const CORNER_BUTTON_BASE_CLASS =
  "relative inline-flex h-7 min-w-9 items-center justify-center gap-1 rounded-full px-2 text-[11.5px] leading-none font-semibold tabular-nums shadow-[0_3px_10px_rgb(0_0_0/0.16)] backdrop-blur-sm after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

export const CORNER_BUTTON_TONE_CLASS: Record<CornerTone, string> = {
  light: 'bg-white/92 text-ink',
  dark: 'bg-ink/60 text-white focus-visible:outline-white',
};

export const CORNER_PANEL_CLASS =
  'absolute top-full right-0 z-4 mt-1.5 min-w-full overflow-hidden rounded-xl bg-white p-1 text-ink shadow-[0_8px_24px_rgb(0_0_0/0.18)] ring-1 ring-black/5 [&[hidden]]:hidden';

export const CORNER_OPTION_CLASS =
  'flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-3 text-[13px] font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink aria-[current=true]:bg-brand-soft aria-checked:bg-brand-soft';

export const FLAG_CLASS = 'block h-4.5 w-6 shrink-0';
