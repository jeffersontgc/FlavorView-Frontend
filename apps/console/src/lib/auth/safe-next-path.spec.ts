import { describe, expect, it } from 'vitest';
import { toSafeNextPath } from './safe-next-path';

describe('toSafeNextPath', () => {
  it('keeps an internal path with its query', () => {
    expect(toSafeNextPath('/restaurants?page=2')).toBe('/restaurants?page=2');
  });

  it.each([
    ['an absolute URL', 'https://evil.com'],
    ['a protocol-relative URL', '//evil.com'],
    ['a missing value', null],
    ['an empty value', ''],
    ['a backslash the browser reads as a slash', '/\\evil.com'],
    ['a tab the browser strips', '/\t/evil.com'],
    ['a relative path', 'restaurants'],
  ])('falls back to / for %s', (_label, next) => {
    expect(toSafeNextPath(next)).toBe('/');
  });
});

describe('toSafeNextPath with characters a header cannot carry', () => {
  it('percent-encodes non-Latin-1 characters so the Location header stays valid', () => {
    expect(toSafeNextPath('/中')).toBe('/%E4%B8%AD');
  });

  it('percent-encodes them in the query and keeps the hash', () => {
    expect(toSafeNextPath('/restaurants?search=中#top')).toBe('/restaurants?search=%E4%B8%AD#top');
  });

  it('keeps an already encoded path as it is', () => {
    expect(toSafeNextPath('/restaurants%2Fx?page=2')).toBe('/restaurants%2Fx?page=2');
  });
});

describe('toSafeNextPath length bound', () => {
  it('falls back to / when the encoded path exceeds what the sign in form accepts', () => {
    expect(toSafeNextPath(`/${'中'.repeat(700)}`)).toBe('/');
  });
});
