const NO_STORE = 'no-store';
const BFF_API_PREFIX = '/api/';

export type BffErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'UNPROCESSABLE'
  | 'TOO_MANY_REQUESTS'
  | 'UPSTREAM_UNAVAILABLE'
  | 'INTERNAL_SERVER_ERROR';

const ERROR_CODE_BY_STATUS: Record<number, BffErrorCode> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  422: 'UNPROCESSABLE',
  429: 'TOO_MANY_REQUESTS',
  502: 'UPSTREAM_UNAVAILABLE',
};

export const toBffErrorCode = (status: number): BffErrorCode => ERROR_CODE_BY_STATUS[status] ?? 'INTERNAL_SERVER_ERROR';

export const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': NO_STORE },
  });

// The status is kept as the API answered it; the body never carries raw API messages
export const errorResponse = (status: number): Response => jsonResponse({ error: toBffErrorCode(status) }, status);

export const isBffPath = (pathname: string): boolean => pathname.startsWith(BFF_API_PREFIX);

// The browser cannot follow a login redirect from a fetch: a BFF path answers 401 / 403 instead
export const toBffAuthResponse = (response: Response): Response => {
  const location = response.headers.get('location');
  if (response.status < 300 || response.status >= 400 || !location) return response;
  return errorResponse(location.includes('error=forbidden') ? 403 : 401);
};

type OriginCheck = {
  isMutation: boolean;
  // PUBLIC_ORIGIN: behind a TLS proxy the request URL is the internal one (http://host:port), not what the browser sent
  publicOrigin?: string;
};

// The origin the browser must state: the configured public one, else the request URL's (development)
const resolveExpectedOrigin = (requestUrl: URL, publicOrigin: string | undefined): string =>
  publicOrigin ? new URL(publicOrigin).origin : requestUrl.origin;

// A request that states another origin is rejected. Mutations must state their own origin;
// a GET only needs to not state a foreign one (SameSite=strict cookies already keep it out)
export const isSameOriginRequest = (request: Request, requestUrl: URL, { isMutation, publicOrigin }: OriginCheck): boolean => {
  const origin = request.headers.get('origin');
  if (origin === null) return !isMutation && request.headers.get('sec-fetch-site') !== 'cross-site';
  return origin === resolveExpectedOrigin(requestUrl, publicOrigin);
};
