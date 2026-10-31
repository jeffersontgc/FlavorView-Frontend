// Mirrors web-be DISH_SCAN_LIMITS / SCAN_PHOTO
export const MIN_SCAN_PHOTOS = 20;
export const MAX_SCAN_PHOTOS = 150;
export const MAX_SCANS_PER_DISH = 3;
export const MIN_PLATE_DIAMETER_CM = 10;
export const MAX_PLATE_DIAMETER_CM = 60;
export const DEFAULT_PLATE_DIAMETER_CM = 27;
// The API keeps one decimal
export const PLATE_DIAMETER_STEP_CM = 0.1;
export const MIN_COVERAGE_PERCENT = 0;
export const MAX_COVERAGE_PERCENT = 100;

export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
// Multipart framing (boundaries, the index and ring fields, the file headers) on top of the photo itself
export const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
export const MAX_PHOTO_BODY_BYTES = MAX_PHOTO_BYTES + MULTIPART_OVERHEAD_BYTES;

export const NO_STORE = 'no-store';
export const MULTIPART_CONTENT_TYPE = 'multipart/form-data';
export const BFF_API_PREFIX = '/api/';
