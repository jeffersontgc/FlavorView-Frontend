import type { AstroCookies } from 'astro';
import { FLAVORVIEW_API_URL } from 'astro:env/server';
import { applyPostedImageFiles, uploadImageFile, type ImageFileFailure, type ImageFileField } from '@flavorview/utils/image-upload';
import { readSessionTokens } from '../auth/session-cookies';

/**
 * No-JS path of the image fields: the original photos posted with the form are uploaded (the API crops them to
 * the exact size) and their URLs replace the URL fields before the action reads them
 */
export const uploadPostedImages = (
  formData: FormData,
  fields: readonly ImageFileField[],
  context: { cookies: AstroCookies },
  restaurantUuid?: string,
): Promise<ImageFileFailure | undefined> =>
  applyPostedImageFiles(formData, fields, (file, kind) =>
    uploadImageFile({
      file,
      fileName: file.name,
      kind,
      restaurantUuid,
      apiUrl: FLAVORVIEW_API_URL,
      accessToken: readSessionTokens(context.cookies).accessToken ?? '',
    }),
  );
