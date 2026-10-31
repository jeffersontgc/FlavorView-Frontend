import { describe, expect, it } from 'vitest';
import { toApiErrorCode } from './api-error';

describe('toApiErrorCode', () => {
  it.each([
    'AR_INACTIVE',
    'AR_LIMIT_REACHED',
    'DISH_SCAN_LIMIT',
    'NOT_ENOUGH_PHOTOS',
    'DISH_SCAN_NOT_SUBMITTABLE',
    'DISH_SCAN_NOT_READY',
    'DISH_SCAN_NOT_DISCARDABLE',
  ])('knows the dish scan code %s', (code) => {
    expect(toApiErrorCode(code)).toBe(code);
  });

  it.each(['UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'TOO_MANY_REQUESTS'])('knows the generic code %s', (code) => {
    expect(toApiErrorCode(code)).toBe(code);
  });

  it.each([undefined, null, 42, 'SOMETHING_NEW', 'not_found'])('falls back to INTERNAL_SERVER_ERROR for %o', (value) => {
    expect(toApiErrorCode(value)).toBe('INTERNAL_SERVER_ERROR');
  });
});
