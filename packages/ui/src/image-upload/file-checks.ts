import { ACCEPTED_IMAGE_TYPES } from '@flavorview/utils/image-upload-constants';
import { IMAGE_UPLOAD_COPY } from './image-upload-copy';

// The browser decodes and crops the photo, so the original may be large; past this a phone may run out of memory
export const MAX_SOURCE_FILE_BYTES = 40 * 1024 * 1024;

export type FileCheck = { ok: true } | { ok: false; message: string };

const isAcceptedType = (type: string): boolean => (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type.toLowerCase());

// A picked or dropped file, before decoding it
export const checkSourceFile = (file: { type: string; size: number }): FileCheck => {
  if (!isAcceptedType(file.type)) return { ok: false, message: IMAGE_UPLOAD_COPY.wrongType };
  if (file.size > MAX_SOURCE_FILE_BYTES) return { ok: false, message: IMAGE_UPLOAD_COPY.tooLarge };
  if (file.size === 0) return { ok: false, message: IMAGE_UPLOAD_COPY.unreadable };
  return { ok: true };
};

// Message of a failed upload, from the BFF status (0: no answer at all)
export const describeUploadFailure = (status: number): string => {
  if (status === 413) return IMAGE_UPLOAD_COPY.tooLargeAfterCrop;
  if (status === 415 || status === 422) return IMAGE_UPLOAD_COPY.unreadable;
  if (status === 429) return IMAGE_UPLOAD_COPY.tooManyUploads;
  if (status === 401 || status === 403) return IMAGE_UPLOAD_COPY.sessionExpired;
  return IMAGE_UPLOAD_COPY.uploadFailed;
};

// Percentage shown while uploading; never 100 before the server answers
export const toProgressPercent = (loaded: number, total: number): number => {
  if (!(total > 0)) return 0;
  return Math.min(Math.round((loaded / total) * 100), 99);
};
