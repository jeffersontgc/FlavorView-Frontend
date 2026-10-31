import type { AstroCookies } from 'astro';
import { HomeSummaryDocument } from '../../../graphql/generated/graphql';
import { apiRequest } from '../api';
import { toHomeErrorMessage, type HomeSummary } from './home-view';

export type HomeResult =
  | { summary: HomeSummary; errorMessage?: undefined }
  | { summary?: undefined; errorMessage: string };

export const loadHome = async (cookies: AstroCookies): Promise<HomeResult> => {
  try {
    const { data } = await apiRequest(HomeSummaryDocument, {}, { cookies });
    return { summary: data };
  } catch (error) {
    return { errorMessage: toHomeErrorMessage(error) };
  }
};
