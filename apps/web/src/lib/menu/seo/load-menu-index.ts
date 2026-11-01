import { FLAVORVIEW_API_URL, FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';
import { requestGraphQL } from '@flavorview/utils/api-client';
import { buildForwardedClient, runForClient } from '@flavorview/utils/forwarded-client';
import { PublicMenuSlugsDocument } from '../../../../graphql/generated/graphql';
import type { MenuRef } from './crawler-files';

// Every menu being served, for the sitemap; null when the API cannot answer (the sitemap then says "try later")
export const loadMenuIndex = async (readClientAddress: () => string): Promise<MenuRef[] | null> => {
  const client = buildForwardedClient(readClientAddress, FLAVORVIEW_INTERNAL_SECRET);
  try {
    const { data } = await runForClient(client, () =>
      requestGraphQL(PublicMenuSlugsDocument, {}, { apiUrl: FLAVORVIEW_API_URL }),
    );
    return data.publicMenuSlugs;
  } catch (error) {
    console.error('The menu index could not be loaded', error);
    return null;
  }
};
