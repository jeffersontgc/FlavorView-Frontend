import { FLAVORVIEW_API_URL, FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';
import { requestGraphQL } from '@flavorview/utils/api-client';
import { buildForwardedClient, runForClient } from '@flavorview/utils/forwarded-client';
import { RecordDishViewDocument } from '../../../graphql/generated/graphql';
import { MAX_DISH_VIEW_BODY_LENGTH } from './constants';
import { parseDishViewPayload } from './dish-view.helpers';

const readPayload = async (request: Request): Promise<unknown> => {
  const body = await request.text();
  return body.length <= MAX_DISH_VIEW_BODY_LENGTH ? JSON.parse(body) : null;
};

// Forwards one dish view to the API with the diner's address (its rate limit counts each diner, not this server).
// A view is a statistic: any failure is logged here and never reaches the browser
export const recordDishView = async (request: Request, readClientAddress: () => string): Promise<void> => {
  try {
    const input = parseDishViewPayload(await readPayload(request));
    if (!input) return;
    const client = buildForwardedClient(readClientAddress, FLAVORVIEW_INTERNAL_SECRET);
    await runForClient(client, () => requestGraphQL(RecordDishViewDocument, { input }, { apiUrl: FLAVORVIEW_API_URL }));
  } catch (error) {
    console.error('A dish view could not be recorded', error);
  }
};
