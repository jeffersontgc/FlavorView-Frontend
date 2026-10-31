import { describe, expect, it } from 'vitest';
import { errorResponse, isBffPath, isSameOriginRequest, toBffAuthResponse, toBffErrorCode } from './bff-response';

const ORIGIN = 'http://localhost:4324';
const URL_ON_ADMIN = new URL('/api/scans/x/photos', ORIGIN);

const requestWith = (headers: Record<string, string>, method = 'POST'): Request => new Request(URL_ON_ADMIN, { method, headers });

describe('isSameOriginRequest', () => {
  it('accepts a mutation that states its own origin', () => {
    expect(isSameOriginRequest(requestWith({ origin: ORIGIN }), URL_ON_ADMIN, { isMutation: true })).toBe(true);
  });

  it('rejects a mutation from a foreign origin', () => {
    expect(isSameOriginRequest(requestWith({ origin: 'https://evil.example' }), URL_ON_ADMIN, { isMutation: true })).toBe(false);
  });

  it('rejects a mutation that does not state any origin', () => {
    expect(isSameOriginRequest(requestWith({}), URL_ON_ADMIN, { isMutation: true })).toBe(false);
  });

  it('accepts a GET without an origin unless the browser says it is cross-site', () => {
    expect(isSameOriginRequest(requestWith({}, 'GET'), URL_ON_ADMIN, { isMutation: false })).toBe(true);
    expect(isSameOriginRequest(requestWith({ 'sec-fetch-site': 'same-origin' }, 'GET'), URL_ON_ADMIN, { isMutation: false })).toBe(true);
    expect(isSameOriginRequest(requestWith({ 'sec-fetch-site': 'cross-site' }, 'GET'), URL_ON_ADMIN, { isMutation: false })).toBe(false);
  });

  it('accepts the configured public origin behind a proxy (the request URL is the internal one)', () => {
    const internalUrl = new URL('/api/scans/x/photos', 'http://127.0.0.1:4324');
    const fromBrowser = requestWith({ origin: 'https://admin.flavorview.app' });

    expect(isSameOriginRequest(fromBrowser, internalUrl, { isMutation: true, publicOrigin: 'https://admin.flavorview.app' })).toBe(true);
    // Without the setting the same request is refused: this is the bug the setting fixes
    expect(isSameOriginRequest(fromBrowser, internalUrl, { isMutation: true })).toBe(false);
  });

  it('rejects the internal origin once a public origin is configured', () => {
    expect(
      isSameOriginRequest(requestWith({ origin: ORIGIN }), URL_ON_ADMIN, { isMutation: true, publicOrigin: 'https://admin.flavorview.app/' }),
    ).toBe(false);
  });

  it('rejects a GET that states a foreign origin', () => {
    expect(isSameOriginRequest(requestWith({ origin: 'https://evil.example' }, 'GET'), URL_ON_ADMIN, { isMutation: false })).toBe(false);
  });
});

describe('toBffAuthResponse', () => {
  const redirect = (location: string) => new Response(null, { status: 302, headers: { location } });

  it('turns the login redirect into a 401 JSON answer', async () => {
    const response = toBffAuthResponse(redirect('/login?next=%2Fapi%2Fscans'));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'UNAUTHENTICATED' });
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('turns the forbidden redirect into a 403', () => {
    expect(toBffAuthResponse(redirect('/login?error=forbidden')).status).toBe(403);
  });

  it('leaves any other response untouched', () => {
    const page = new Response('ok');
    const unavailable = new Response('down', { status: 503 });

    expect(toBffAuthResponse(page)).toBe(page);
    expect(toBffAuthResponse(unavailable)).toBe(unavailable);
  });
});

describe('error codes', () => {
  it.each([
    [400, 'BAD_REQUEST'],
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [413, 'PAYLOAD_TOO_LARGE'],
    [415, 'UNSUPPORTED_MEDIA_TYPE'],
    [422, 'UNPROCESSABLE'],
    [429, 'TOO_MANY_REQUESTS'],
    [502, 'UPSTREAM_UNAVAILABLE'],
    [500, 'INTERNAL_SERVER_ERROR'],
    [418, 'INTERNAL_SERVER_ERROR'],
  ] as const)('maps %s to %s', (status, code) => {
    expect(toBffErrorCode(status)).toBe(code);
  });

  it('answers with the status and the code only', async () => {
    const response = errorResponse(404);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'NOT_FOUND' });
  });

  it('only treats /api/ paths as BFF paths', () => {
    expect(isBffPath('/api/scans/x/status')).toBe(true);
    expect(isBffPath('/apix')).toBe(false);
    expect(isBffPath('/menu')).toBe(false);
  });
});
