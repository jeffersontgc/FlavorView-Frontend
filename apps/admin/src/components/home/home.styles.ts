// Every bento tile: the mockup uses 18px padding and no shadow (overrides the Card defaults)
export const TILE_CLASSES = 'relative overflow-hidden p-4.5! shadow-none!';

export const HERO_CLASSES = `${TILE_CLASSES} flex flex-col justify-between gap-8 rail:col-span-8 rail:row-span-2 bg-[radial-gradient(120%_120%_at_100%_0%,color-mix(in_srgb,var(--color-primary)_10%,transparent),transparent_55%)]`;

export const QR_TILE_CLASSES = `${TILE_CLASSES} flex flex-col items-center justify-center gap-3 text-center rail:col-span-4 rail:row-span-2`;

export const STAT_TILE_CLASSES = `${TILE_CLASSES} rail:col-span-3`;

export const WIDE_TILE_CLASSES = `${TILE_CLASSES} rail:col-span-6`;

export const TILE_ROW_CLASSES = 'flex items-center gap-3 border-t border-border py-2.5 first-of-type:border-t-0';

export const THUMB_CLASSES =
  'grid size-10 flex-none place-items-center overflow-hidden rounded-[10px] bg-surface-2 text-subtle';
