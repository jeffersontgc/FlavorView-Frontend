import { lookup } from 'node:dns';
import type { IncomingMessage } from 'node:http';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { LookupFunction } from 'node:net';
import { classifyImageSource, isPublicIpAddress, type ImageSourceKind } from './image-source-policy';

// Downloads an owner's image for resizing, without becoming an SSRF hole:
// - only URLs image-source-policy accepts, re-checked on every redirect;
// - remote names must resolve to public addresses only, checked when the socket connects (no DNS rebinding window);
// - only raster image types, up to a size cap, within a time limit.

export type ImageFetchLimits = { maxBytes: number; timeoutMs: number; maxRedirects: number };
export type ImageFetchFailure = 'blocked' | 'not-image' | 'too-large' | 'failed';
export type ImageFetchResult = { kind: 'image'; bytes: Buffer } | { kind: 'error'; reason: ImageFetchFailure };

type FetchStep = ImageFetchResult | { kind: 'redirect'; location: string };

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const OK_STATUS = 200;
const IMAGE_CONTENT_TYPE_PREFIX = 'image/';
// Vector images are not resized (and an SVG can carry scripts)
const SVG_CONTENT_TYPE = 'image/svg+xml';
const REQUEST_HEADERS = { accept: 'image/avif,image/webp,image/*;q=0.8', 'user-agent': 'FlavorView-Menu-Images' };

const createBlockedAddressError = (hostname: string): NodeJS.ErrnoException => {
  const error: NodeJS.ErrnoException = new Error(`${hostname} resolves to an internal address`);
  error.code = 'EADDRBLOCKED';
  return error;
};

// Resolves like the default lookup, but refuses a name when any of its addresses is internal
const lookupPublicAddress: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { family: options.family, hints: options.hints, all: true }, (error, addresses) => {
    if (error) {
      callback(error, '', 0);
      return;
    }
    const [firstAddress] = addresses;
    if (!firstAddress || addresses.some(({ address }) => !isPublicIpAddress(address))) {
      callback(createBlockedAddressError(hostname), '', 0);
      return;
    }
    if (options.all) callback(null, addresses);
    else callback(null, firstAddress.address, firstAddress.family);
  });
};

const isRasterImage = (contentType: string | undefined): boolean => {
  const mediaType = contentType?.split(';')[0]?.trim().toLowerCase() ?? '';
  return mediaType.startsWith(IMAGE_CONTENT_TYPE_PREFIX) && mediaType !== SVG_CONTENT_TYPE;
};

const readBody = (response: IncomingMessage, maxBytes: number): Promise<ImageFetchResult> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let receivedBytes = 0;
    response.on('data', (chunk: Buffer) => {
      receivedBytes += chunk.length;
      if (receivedBytes > maxBytes) {
        response.destroy();
        resolve({ kind: 'error', reason: 'too-large' });
        return;
      }
      chunks.push(chunk);
    });
    response.on('end', () => resolve({ kind: 'image', bytes: Buffer.concat(chunks) }));
    response.on('error', () => resolve({ kind: 'error', reason: 'failed' }));
    // Cut before the end (timeout, connection lost); after 'end' this resolves nothing new
    response.on('close', () => resolve({ kind: 'error', reason: 'failed' }));
  });

const getResponseFailure = (response: IncomingMessage, maxBytes: number): ImageFetchFailure | null => {
  if (response.statusCode !== OK_STATUS) return 'failed';
  if (!isRasterImage(response.headers['content-type'])) return 'not-image';
  if (Number(response.headers['content-length'] ?? 0) > maxBytes) return 'too-large';
  return null;
};

const handleResponse = (response: IncomingMessage, maxBytes: number): Promise<FetchStep> => {
  const { statusCode = 0, headers } = response;
  if (REDIRECT_STATUSES.has(statusCode) && headers.location) {
    response.resume();
    return Promise.resolve({ kind: 'redirect', location: headers.location });
  }
  const failure = getResponseFailure(response, maxBytes);
  if (failure) {
    response.destroy();
    return Promise.resolve({ kind: 'error', reason: failure });
  }
  return readBody(response, maxBytes);
};

const requestOnce = (url: URL, sourceKind: ImageSourceKind, limits: ImageFetchLimits): Promise<FetchStep> =>
  new Promise((resolve) => {
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const request = send(url, {
      headers: REQUEST_HEADERS,
      // The configured storage may live on this machine (development); everything else must be public
      lookup: sourceKind === 'remote' ? lookupPublicAddress : undefined,
      signal: AbortSignal.timeout(limits.timeoutMs),
    });
    request.on('response', (response) => {
      void handleResponse(response, limits.maxBytes).then(resolve);
    });
    request.on('error', (error: NodeJS.ErrnoException) => {
      resolve({ kind: 'error', reason: error.code === 'EADDRBLOCKED' ? 'blocked' : 'failed' });
    });
    request.end();
  });

export const fetchImageSafely = async (
  src: string,
  storageBaseUrl: string | null,
  limits: ImageFetchLimits,
): Promise<ImageFetchResult> => {
  let currentUrl = src;
  for (let redirects = 0; redirects <= limits.maxRedirects; redirects++) {
    const sourceKind = classifyImageSource(currentUrl, storageBaseUrl);
    if (!sourceKind) return { kind: 'error', reason: 'blocked' };
    const step = await requestOnce(new URL(currentUrl), sourceKind, limits);
    if (step.kind !== 'redirect') return step;
    currentUrl = new URL(step.location, currentUrl).toString();
  }
  return { kind: 'error', reason: 'failed' };
};
