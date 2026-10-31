import type { AstroCookies } from 'astro';
import { OwnersDocument } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import { PAGE_SIZE, toRestaurantsErrorMessage } from '../restaurants/restaurants-view';
import { OWNERS_MESSAGES, toOwnersFilter, type OwnersPage, type OwnersParams } from './owners-view';

export type OwnersResult =
  | { owners: OwnersPage; errorMessage?: undefined }
  | { owners?: undefined; errorMessage: string };

export const loadOwners = async (cookies: AstroCookies, params: OwnersParams): Promise<OwnersResult> => {
  try {
    const { data } = await apiRequest(
      OwnersDocument,
      { filter: toOwnersFilter(params), pagination: { page: params.page, take: PAGE_SIZE } },
      { cookies },
    );
    return { owners: data.owners };
  } catch (error) {
    return { errorMessage: toRestaurantsErrorMessage(error, OWNERS_MESSAGES.LOAD_FAILED) };
  }
};
