import { describe, expect, it } from 'vitest';
import { buildLockedBodyStyle, getScrollbarWidth } from './scroll-lock.helpers';

describe('page scroll lock math', () => {
  it('pins the body at the current offset, so the page does not jump', () => {
    expect(buildLockedBodyStyle(1036, 0)).toEqual({ position: 'fixed', top: '-1036px', insetInline: '0' });
  });

  it('pins at 0 at the top of the page, and never below it (iOS overscroll)', () => {
    expect(buildLockedBodyStyle(0, 0).top).toBe('-0px');
    expect(buildLockedBodyStyle(-40, 0).top).toBe('-0px');
  });

  it('keeps the width of a classic scrollbar so nothing shifts sideways', () => {
    expect(getScrollbarWidth(1280, 1265)).toBe(15);
    expect(buildLockedBodyStyle(200, 15)).toMatchObject({ paddingRight: '15px' });
  });

  it('adds no padding with overlay scrollbars (phones)', () => {
    expect(getScrollbarWidth(390, 390)).toBe(0);
    expect(buildLockedBodyStyle(200, 0)).not.toHaveProperty('paddingRight');
  });
});
