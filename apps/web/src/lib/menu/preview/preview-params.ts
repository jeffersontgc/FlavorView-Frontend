import {
  MENU_TEMPLATE_KEYS,
  PREVIEW_TEMPLATE_PARAM,
  PREVIEW_THUMB_PARAM,
  PREVIEW_THUMB_VALUE,
  PREVIEW_TOKEN_PARAM,
} from '@flavorview/utils/menu-preview';
import type { MenuTemplate } from '../../../../graphql/generated/graphql';

const TEMPLATE_KEYS: readonly MenuTemplate[] = MENU_TEMPLATE_KEYS;

// The `template` query value of the preview URL, or null when it is not one of the ten templates
export const parsePreviewTemplate = (value: string | null): MenuTemplate | null =>
  TEMPLATE_KEYS.find((template) => template === value) ?? null;

// The query that makes a link of the preview page stay in the preview: without it a link (made for the no-JS
// case) would land on the "expired" page
export const buildPreviewQuery = (url: URL): URLSearchParams => {
  const query = new URLSearchParams();
  [PREVIEW_TOKEN_PARAM, PREVIEW_TEMPLATE_PARAM, PREVIEW_THUMB_PARAM].forEach((name) => {
    const value = url.searchParams.get(name);
    if (value !== null) query.set(name, value);
  });
  return query;
};

export const isThumbPreview = (url: URL): boolean => url.searchParams.get(PREVIEW_THUMB_PARAM) === PREVIEW_THUMB_VALUE;
