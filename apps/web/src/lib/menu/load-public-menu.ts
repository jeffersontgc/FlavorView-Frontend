import { FLAVORVIEW_API_URL, FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';
import { requestGraphQL } from '@flavorview/utils/api-client';
import { ApiError } from '@flavorview/utils/api-error';
import { buildForwardedClient, runForClient } from '@flavorview/utils/forwarded-client';
import { PublicMenuDocument, PublicMenuWithoutGalleryDocument } from '../../../graphql/generated/graphql';
import { MENU_NOT_FOUND_CODE, MENU_UNAVAILABLE_CODE } from './constants';
import { addSinglePhotoGallery, isMissingGalleryError } from './load-public-menu.helpers';
import type { PublicMenu } from './menu-view';

// What the page renders:
// - menu: the restaurant and its categories
// - notFound: the slug is unknown or the restaurant was deleted (API code NOT_FOUND)
// - unavailable: the restaurant exists but is switched off by root or its owner is deactivated (MENU_UNAVAILABLE);
//   the API sends no restaurant data with it
// - error: network failure or an unexpected API answer (5xx, rate limit...)
export type PublicMenuResult =
  | { kind: 'menu'; menu: PublicMenu }
  | { kind: 'notFound' }
  | { kind: 'unavailable' }
  | { kind: 'error' };

const fetchMenu = async (slug: string): Promise<PublicMenu> => {
  const options = { apiUrl: FLAVORVIEW_API_URL };
  try {
    return (await requestGraphQL(PublicMenuDocument, { slug }, options)).data.publicMenu;
  } catch (error) {
    // The web can ship before the API that has the gallery: the menu still shows, one photo per dish
    if (!isMissingGalleryError(error)) throw error;
    return addSinglePhotoGallery((await requestGraphQL(PublicMenuWithoutGalleryDocument, { slug }, options)).data.publicMenu);
  }
};

// The diner's address travels to the API so its rate limit counts each diner, not this server
export const loadPublicMenu = async (slug: string, readClientAddress: () => string): Promise<PublicMenuResult> => {
  const client = buildForwardedClient(readClientAddress, FLAVORVIEW_INTERNAL_SECRET);
  try {
    return { kind: 'menu', menu: await runForClient(client, () => fetchMenu(slug)) };
  } catch (error) {
    if (error instanceof ApiError && error.code === MENU_NOT_FOUND_CODE) return { kind: 'notFound' };
    if (error instanceof ApiError && error.code === MENU_UNAVAILABLE_CODE) return { kind: 'unavailable' };
    console.error('Public menu could not be loaded', error);
    return { kind: 'error' };
  }
};
