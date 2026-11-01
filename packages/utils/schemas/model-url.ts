// Same patterns as MODEL_URL_PATTERNS of the API: the file extension tells the viewer the format.
// Kept apart from the schemas so browser scripts can use them without bundling zod.
export const MODEL_URL_PATTERNS = {
  GLB: /\.glb(?:[?#].*)?$/i,
  USDZ: /\.usdz(?:[?#].*)?$/i,
} as const;

const HTTPS_PROTOCOL = 'https:';

export const isHttpsUrl = (value: string): boolean => {
  try {
    return new URL(value).protocol === HTTPS_PROTOCOL;
  } catch {
    return false;
  }
};

const TRAILING_SLASHES = /\/+$/;

// Our own file storage (scan models): its base comes from config (FLAVORVIEW_FILES_URL) and is plain http on
// localhost in development. Only URLs under that base get past the https rule, never any http host
export const isFilesStorageUrl = (value: string, filesBaseUrl: string | undefined): boolean =>
  Boolean(filesBaseUrl) && value.startsWith(`${(filesBaseUrl ?? '').replace(TRAILING_SLASHES, '')}/`);

// A 3D model URL the API accepts: https, or a file of our storage. Same rule as the API (DishesService)
export const isAllowedModelUrl = (value: string, filesBaseUrl: string | undefined): boolean =>
  isHttpsUrl(value) || isFilesStorageUrl(value, filesBaseUrl);

// A dish photo URL the API accepts: same rule as the models (https, or a file of our storage)
export const isAllowedPhotoUrl = (value: string, filesBaseUrl: string | undefined): boolean =>
  isHttpsUrl(value) || isFilesStorageUrl(value, filesBaseUrl);
