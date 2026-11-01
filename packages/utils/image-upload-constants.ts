// Browser-safe constants of the image upload (the server helpers live in image-upload.ts)

// POST /uploads/images of the API, and the same-origin BFF route of the admin and the console that relays to it
export const IMAGE_UPLOAD_API_PATH = '/uploads/images';
export const IMAGE_UPLOAD_BFF_PATH = '/api/uploads/images';

// Multipart fields (web-be IMAGE_UPLOAD.FIELD_NAME and UploadImageBody)
export const IMAGE_UPLOAD_FIELDS = {
  file: 'file',
  kind: 'kind',
  restaurantUuid: 'restaurantUuid',
} as const;

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ACCEPTED_IMAGE_TYPES_ATTRIBUTE = ACCEPTED_IMAGE_TYPES.join(',');

// The relayed body: the browser sends a cropped WebP of a few hundred KB; Vercel refuses bodies over 4.5 MB anyway
export const MAX_IMAGE_UPLOAD_BODY_BYTES = 4_500_000;

// Name of the plain file input that carries the original photo when the page runs without JS
export const buildImageFileFieldName = (urlFieldName: string): string => `${urlFieldName}File`;
