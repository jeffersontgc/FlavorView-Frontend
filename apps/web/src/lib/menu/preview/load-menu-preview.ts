import { FLAVORVIEW_API_URL, FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';
import { requestGraphQL } from '@flavorview/utils/api-client';
import { ApiError } from '@flavorview/utils/api-error';
import { buildForwardedClient, runForClient } from '@flavorview/utils/forwarded-client';
import { MenuPreviewDocument, type MenuTemplate } from '../../../../graphql/generated/graphql';
import type { PublicMenu } from '../menu-view';

// What the preview page renders:
// - menu: the restaurant with the chosen template
// - expired: the API refused the token (invalid, expired or for another restaurant)
// - error: network failure or an unexpected API answer
export type MenuPreviewResult = { kind: 'menu'; menu: PublicMenu } | { kind: 'expired' } | { kind: 'error' };

export const loadMenuPreview = async (token: string, template: MenuTemplate, readClientAddress: () => string): Promise<MenuPreviewResult> => {
  const client = buildForwardedClient(readClientAddress, FLAVORVIEW_INTERNAL_SECRET);
  try {
    const response = await runForClient(client, () =>
      requestGraphQL(MenuPreviewDocument, { token, template }, { apiUrl: FLAVORVIEW_API_URL }),
    );
    return { kind: 'menu', menu: response.data.menuPreview };
  } catch (error) {
    if (error instanceof ApiError) return { kind: 'expired' };
    console.error('Menu preview could not be loaded', error);
    return { kind: 'error' };
  }
};
