import { describe, expect, it } from 'vitest';
import { ApiError, type ApiErrorCode } from '@flavorview/utils/api-error';
import { SCAN_ERROR_MESSAGES, toScanFailure } from './scan-errors';

const SCAN_CODES = Object.keys(SCAN_ERROR_MESSAGES).filter((code) => code !== 'GENERIC') as ApiErrorCode[];

describe('toScanFailure', () => {
  it.each(SCAN_CODES)('gives %s its own Spanish copy, never the raw API message', (code) => {
    const failure = toScanFailure(new ApiError('internal detail from the API', code));

    expect(failure).toEqual({ ok: false, code, message: SCAN_ERROR_MESSAGES[code as keyof typeof SCAN_ERROR_MESSAGES] });
    expect(failure.message).not.toContain('internal detail');
  });

  it('covers every scan domain code the API sends', () => {
    expect(SCAN_CODES.sort()).toEqual(
      [
        'AR_INACTIVE',
        'AR_LIMIT_REACHED',
        'DISH_SCAN_LIMIT',
        'DISH_SCAN_NOT_DISCARDABLE',
        'DISH_SCAN_NOT_READY',
        'DISH_SCAN_NOT_SUBMITTABLE',
        'NOT_ENOUGH_PHOTOS',
        'NOT_FOUND',
      ].sort(),
    );
  });

  it('keeps the message of a network error, which is already safe to show', () => {
    expect(toScanFailure(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'))).toEqual({
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'No se pudo conectar con el servidor',
    });
  });

  it('gives an unknown code the generic copy', () => {
    expect(toScanFailure(new ApiError('Boom: stack trace', 'INTERNAL_SERVER_ERROR')).message).toBe(SCAN_ERROR_MESSAGES.GENERIC);
  });

  it('gives a non-API error the generic copy', () => {
    expect(toScanFailure(new TypeError('x is undefined'))).toEqual({
      ok: false,
      code: 'INTERNAL_SERVER_ERROR',
      message: SCAN_ERROR_MESSAGES.GENERIC,
    });
  });
});
