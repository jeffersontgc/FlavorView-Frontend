import type { AstroCookies } from 'astro';
import {
  PREVIEW_TEMPLATE_PARAM,
  PREVIEW_THUMB_PARAM,
  PREVIEW_THUMB_VALUE,
  PREVIEW_TOKEN_PARAM,
} from '@flavorview/utils/menu-preview';
import { CreateMenuPreviewTokenDocument, type MenuTemplate } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';

// Owner-only page of the public web app that renders the real menu with any template (it accepts being framed
// only by this panel). `thumb` makes it a non-interactive miniature
const MENU_PREVIEW_PATH = '/vista-previa';

export const buildMenuPreviewUrl = (webBaseUrl: string, token: string, template: MenuTemplate, isThumb: boolean): string => {
  const url = new URL(MENU_PREVIEW_PATH, webBaseUrl);
  url.searchParams.set(PREVIEW_TOKEN_PARAM, token);
  url.searchParams.set(PREVIEW_TEMPLATE_PARAM, template);
  if (isThumb) url.searchParams.set(PREVIEW_THUMB_PARAM, PREVIEW_THUMB_VALUE);
  return url.toString();
};

// Asked once per page render; when it expires while the page is open, the preview itself says so.
// Null when it could not be issued: the card then tells the owner and still lets them pick a template
export const loadMenuPreviewToken = async (cookies: AstroCookies): Promise<string | null> => {
  try {
    const { data } = await apiRequest(CreateMenuPreviewTokenDocument, {}, { cookies });
    return data.createMenuPreviewToken;
  } catch {
    return null;
  }
};
