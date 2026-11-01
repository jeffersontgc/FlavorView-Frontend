import { buildForwardingHeaders } from './forwarded-client';
import { IMAGE_UPLOAD_API_PATH, IMAGE_UPLOAD_FIELDS, buildImageFileFieldName } from './image-upload-constants';
import type { ImageUploadKind } from './restaurant-image-specs';

export * from './image-upload-constants';

export type UploadedImage = { url: string; width: number; height: number; kind: ImageUploadKind };

export class ImageUploadError extends Error {
  constructor(readonly status: number) {
    super(`Image upload failed with status ${status}`);
  }
}

export const buildImageUploadApiUrl = (apiUrl: string): URL => new URL(IMAGE_UPLOAD_API_PATH, apiUrl);

type UploadImageFileInput = {
  file: Blob;
  fileName: string;
  kind: ImageUploadKind;
  restaurantUuid?: string;
  // FLAVORVIEW_API_URL (the GraphQL endpoint): the REST route hangs from the same host
  apiUrl: string;
  accessToken: string;
};

const isUploadedImage = (value: unknown): value is UploadedImage =>
  typeof value === 'object' && value !== null && typeof (value as { url?: unknown }).url === 'string';

// Server only: sends a photo posted without JS (the original file) to the API, which crops it to the exact size
export const uploadImageFile = async ({
  file,
  fileName,
  kind,
  restaurantUuid,
  apiUrl,
  accessToken,
}: UploadImageFileInput): Promise<UploadedImage> => {
  const body = new FormData();
  body.append(IMAGE_UPLOAD_FIELDS.kind, kind);
  if (restaurantUuid) body.append(IMAGE_UPLOAD_FIELDS.restaurantUuid, restaurantUuid);
  body.append(IMAGE_UPLOAD_FIELDS.file, file, fileName);
  const response = await fetch(buildImageUploadApiUrl(apiUrl), {
    method: 'POST',
    headers: { ...buildForwardingHeaders(), authorization: `Bearer ${accessToken}` },
    body,
  });
  if (!response.ok) throw new ImageUploadError(response.status);
  const payload: unknown = await response.json();
  if (!isUploadedImage(payload)) throw new ImageUploadError(response.status);
  return payload;
};

export type ImageFileField = { urlFieldName: string; kind: ImageUploadKind };

export type ImageFileFailure = { urlFieldName: string; index: number; status: number };

const isFilledFile = (value: FormDataEntryValue): value is File => typeof value !== 'string' && value.size > 0;

/**
 * Without JS each image field posts its original file next to its URL field (a dish posts one per photo slot,
 * in slot order). Every file is uploaded and its URL replaces the URL at the same position, so the rest of the
 * action validates and saves URLs as always. Returns the first failure, with the position it belongs to.
 */
export const applyPostedImageFiles = async (
  formData: FormData,
  fields: readonly ImageFileField[],
  upload: (file: File, kind: ImageUploadKind) => Promise<UploadedImage>,
): Promise<ImageFileFailure | undefined> => {
  for (const { urlFieldName, kind } of fields) {
    const files = formData.getAll(buildImageFileFieldName(urlFieldName));
    if (!files.some(isFilledFile)) continue;
    const urls = formData.getAll(urlFieldName).map((value) => (typeof value === 'string' ? value : ''));
    for (const [index, file] of files.entries()) {
      if (!isFilledFile(file)) continue;
      try {
        urls[index] = (await upload(file, kind)).url;
      } catch (error) {
        return { urlFieldName, index, status: error instanceof ImageUploadError ? error.status : 0 };
      }
    }
    formData.delete(urlFieldName);
    urls.forEach((url) => formData.append(urlFieldName, url));
  }
  return undefined;
};

// Error under the field whose original photo (no-JS path) could not be uploaded
export const POSTED_IMAGE_FAILED_MESSAGE = 'No se pudo subir la foto. Inténtalo de nuevo o elige otra.';
