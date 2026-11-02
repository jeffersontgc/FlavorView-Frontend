import { FLAVORVIEW_API_URL, FLAVORVIEW_INTERNAL_SECRET } from 'astro:env/server';
import { requestGraphQL } from '@flavorview/utils/api-client';
import { buildForwardedClient, runForClient } from '@flavorview/utils/forwarded-client';
import { RecordDishViewDocument } from '../../../graphql/generated/graphql';
import { MAX_DISH_VIEW_BODY_LENGTH } from './constants';
import { parseDishViewPayload } from './dish-view.helpers';

// The body as text, or null as soon as it is known to be longer than the cap: the declared length rejects it
// before reading anything and the stream is cut at the cap, so an oversized body is never buffered whole
const readCappedBody = async (request: Request): Promise<string | null> => {
  const declaredLength = Number(request.headers.get('content-length'));
  if (declaredLength > MAX_DISH_VIEW_BODY_LENGTH) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let body = '';
  let receivedLength = 0;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    receivedLength += chunk.value.byteLength;
    if (receivedLength > MAX_DISH_VIEW_BODY_LENGTH) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(chunk.value, { stream: true });
  }
  return body + decoder.decode();
};

// Malformed JSON is just a bad request from a client: nothing worth logging
const parseJsonBody = (body: string): unknown => {
  try {
    return JSON.parse(body);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};

// Forwards one dish view to the API with the diner's address (its rate limit counts each diner, not this server).
// A view is a statistic: any failure is logged here and never reaches the browser
export const recordDishView = async (request: Request, readClientAddress: () => string): Promise<void> => {
  try {
    const body = await readCappedBody(request);
    const input = body === null ? null : parseDishViewPayload(parseJsonBody(body));
    if (!input) return;
    const client = buildForwardedClient(readClientAddress, FLAVORVIEW_INTERNAL_SECRET);
    await runForClient(client, () => requestGraphQL(RecordDishViewDocument, { input }, { apiUrl: FLAVORVIEW_API_URL }));
  } catch (error) {
    console.error('A dish view could not be recorded', error);
  }
};
