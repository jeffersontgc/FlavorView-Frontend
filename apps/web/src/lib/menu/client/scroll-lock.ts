import { buildLockedBodyStyle, getScrollbarWidth } from './scroll-lock.helpers';

// Locks the page behind the dish sheet. iOS Safari ignores `overflow: hidden` on the body, so the body is pinned with
// `position: fixed` at the current offset; releasing puts the styles back and returns to that exact offset.
export const lockPageScroll = (): (() => void) => {
  const { body, documentElement } = document;
  const scrollTop = window.scrollY;
  const previousStyle = body.getAttribute('style');
  // Desktop browsers with classic scrollbars: keep the width the scrollbar took, so nothing shifts sideways
  const scrollbarWidth = getScrollbarWidth(window.innerWidth, documentElement.clientWidth);

  Object.assign(body.style, buildLockedBodyStyle(scrollTop, scrollbarWidth));

  return () => {
    if (previousStyle === null) body.removeAttribute('style');
    else body.setAttribute('style', previousStyle);
    window.scrollTo({ top: scrollTop, behavior: 'instant' });
  };
};
