import { describe, expect, it } from 'vitest';
import { checkSourceFile, describeUploadFailure, MAX_SOURCE_FILE_BYTES, toProgressPercent } from './file-checks';
import { IMAGE_UPLOAD_COPY } from './image-upload-copy';

describe('checkSourceFile', () => {
  it('accepts JPEG, PNG and WebP photos', () => {
    ['image/jpeg', 'image/png', 'image/webp', 'IMAGE/JPEG'].forEach((type) => {
      expect(checkSourceFile({ type, size: 2_000_000 })).toEqual({ ok: true });
    });
  });

  it('refuses other types, empty files and huge originals', () => {
    expect(checkSourceFile({ type: 'image/gif', size: 10 })).toEqual({ ok: false, message: IMAGE_UPLOAD_COPY.wrongType });
    expect(checkSourceFile({ type: 'image/heic', size: 10 })).toEqual({ ok: false, message: IMAGE_UPLOAD_COPY.wrongType });
    expect(checkSourceFile({ type: 'image/png', size: 0 })).toEqual({ ok: false, message: IMAGE_UPLOAD_COPY.unreadable });
    expect(checkSourceFile({ type: 'image/png', size: MAX_SOURCE_FILE_BYTES + 1 })).toEqual({ ok: false, message: IMAGE_UPLOAD_COPY.tooLarge });
  });
});

describe('describeUploadFailure', () => {
  it('explains each failure and falls back to the retry message', () => {
    expect(describeUploadFailure(413)).toBe(IMAGE_UPLOAD_COPY.tooLargeAfterCrop);
    expect(describeUploadFailure(415)).toBe(IMAGE_UPLOAD_COPY.unreadable);
    expect(describeUploadFailure(429)).toBe(IMAGE_UPLOAD_COPY.tooManyUploads);
    expect(describeUploadFailure(401)).toBe(IMAGE_UPLOAD_COPY.sessionExpired);
    expect(describeUploadFailure(0)).toBe(IMAGE_UPLOAD_COPY.uploadFailed);
    expect(describeUploadFailure(502)).toBe(IMAGE_UPLOAD_COPY.uploadFailed);
  });
});

describe('toProgressPercent', () => {
  it('rounds and never says 100 before the answer', () => {
    expect(toProgressPercent(0, 0)).toBe(0);
    expect(toProgressPercent(512, 1024)).toBe(50);
    expect(toProgressPercent(1024, 1024)).toBe(99);
  });
});
