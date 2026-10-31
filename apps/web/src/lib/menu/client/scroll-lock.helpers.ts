// Math of the page scroll lock (scroll-lock.ts), free of the DOM so it can be tested on its own

// Width a classic (desktop) scrollbar took; overlay scrollbars (phones) take none
export const getScrollbarWidth = (viewportWidth: number, documentClientWidth: number): number =>
  Math.max(0, viewportWidth - documentClientWidth);

// Body styles that pin the page at its current offset: `top` pulls it up by what was scrolled, so nothing moves
export const buildLockedBodyStyle = (scrollTop: number, scrollbarWidth: number): Record<string, string> => ({
  position: 'fixed',
  top: `-${Math.max(0, scrollTop)}px`,
  insetInline: '0',
  ...(scrollbarWidth > 0 ? { paddingRight: `${scrollbarWidth}px` } : {}),
});

