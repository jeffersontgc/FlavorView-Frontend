import { buildForwardingHeaders } from '@flavorview/utils/forwarded-client';
import { errorResponse, jsonResponse } from './bff-response';
import { MAX_PHOTO_BODY_BYTES, MULTIPART_CONTENT_TYPE } from './scan-constants';

type RelayPhotoInput = {
  request: Request;
  apiPhotosUrl: URL;
  accessToken: string;
};

// Thrown inside the stream when the body goes past the cap
class BodySizeExceededError extends Error {}

const isMultipart = (contentType: string | null): contentType is string =>
  contentType?.toLowerCase().startsWith(MULTIPART_CONTENT_TYPE) ?? false;

const readContentLength = (request: Request): number | undefined => {
  const header = request.headers.get('content-length');
  if (header === null) return undefined;
  const length = Number(header);
  return Number.isInteger(length) && length >= 0 ? length : undefined;
};

type LimitedBody = {
  stream: ReadableStream<Uint8Array>;
  // Reads what the API left unread (up to the cap), so an early API answer is not cut off by a reset connection
  drain: () => Promise<void>;
};

// Counts the bytes going through and fails the stream past the limit, so a body without a
// Content-Length (or one that lies about it) is never buffered beyond the cap
const limitBodySize = (body: ReadableStream<Uint8Array>, maxBytes: number): LimitedBody => {
  const reader = body.getReader();
  let received = 0;
  const readChunk = async (): Promise<Uint8Array | undefined> => {
    const { done, value } = await reader.read();
    if (done) return undefined;
    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel();
      throw new BodySizeExceededError();
    }
    return value;
  };
  const stream = new ReadableStream<Uint8Array>({
    pull: async (controller) => {
      const chunk = await readChunk();
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
    // fetch cancels its body when the API answers early; the incoming request must stay readable to drain it
    cancel: () => undefined,
  });
  const drain = async (): Promise<void> => {
    try {
      while (await readChunk()) continue;
    } catch {
      // Past the cap or already closed: the answer goes out as it is
    }
  };
  return { stream, drain };
};

const isBodySizeFailure = (error: unknown): boolean =>
  error instanceof BodySizeExceededError || (error instanceof Error && error.cause instanceof BodySizeExceededError);

// Streams the multipart body to the API as the signed-in owner; index and ring travel inside the body
export const relayPhoto = async ({ request, apiPhotosUrl, accessToken }: RelayPhotoInput): Promise<Response> => {
  const contentType = request.headers.get('content-type');
  if (!isMultipart(contentType)) return errorResponse(415);
  const contentLength = readContentLength(request);
  if (contentLength !== undefined && contentLength > MAX_PHOTO_BODY_BYTES) return errorResponse(413);
  if (!request.body) return errorResponse(400);

  const limitedBody = limitBodySize(request.body, MAX_PHOTO_BODY_BYTES);
  let apiResponse: Response;
  try {
    apiResponse = await fetch(apiPhotosUrl, {
      method: 'POST',
      headers: {
        ...buildForwardingHeaders(),
        authorization: `Bearer ${accessToken}`,
        'content-type': contentType,
        ...(contentLength === undefined ? {} : { 'content-length': String(contentLength) }),
      },
      body: limitedBody.stream,
      // Required by fetch to send a stream
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
  } catch (error) {
    if (isBodySizeFailure(error)) return errorResponse(413);
    await limitedBody.drain();
    return errorResponse(502);
  }

  if (!apiResponse.ok) {
    await limitedBody.drain();
    return errorResponse(apiResponse.status);
  }
  const payload: unknown = await apiResponse.json().catch(() => null);
  return jsonResponse(payload ?? {}, apiResponse.status);
};
