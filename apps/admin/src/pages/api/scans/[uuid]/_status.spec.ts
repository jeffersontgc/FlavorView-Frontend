import type { APIContext } from 'astro';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCookieJar } from '../../../../lib/auth/cookie-jar.test-helper';
import { GET } from './status';

const ORIGIN = 'http://localhost:4324';
const SCAN_UUID = '1f2e3d4c-5b6a-4798-8a7b-6c5d4e3f2a1b';
const SESSION_COOKIES = { fv_admin_at: 'owner-access-token' };

const FULL_SCAN = {
  uuid: SCAN_UUID,
  status: 'PROCESSING',
  stage: 3,
  photosCount: 64,
  coverage: 97,
  plateDiameterCm: 27,
  failureReason: null,
  glbUrl: null,
  usdzUrl: null,
  sizeBytes: null,
  submittedAt: '2026-10-31T12:00:00.000Z',
  createdAt: '2026-10-31T11:55:00.000Z',
};

const callRoute = ({ uuid = SCAN_UUID, headers = {} }: { uuid?: string; headers?: Record<string, string> } = {}) => {
  const url = new URL(`/api/scans/${uuid}/status`, ORIGIN);
  const context = {
    request: new Request(url, { headers }),
    url,
    params: { uuid },
    cookies: createCookieJar(SESSION_COOKIES).cookies,
  } as unknown as APIContext;
  return GET(context);
};

const mockGraphQL = (payload: unknown) => vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(payload));

const graphQLError = (code: string) => ({ data: null, errors: [{ message: `Dish scan ${SCAN_UUID} lookup failed`, extensions: { code } }] });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/scans/[uuid]/status', () => {
  it('answers only the slim fields the polling screen needs', async () => {
    const fetchMock = mockGraphQL({ data: { myDishScan: FULL_SCAN } });

    const response = await callRoute();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      uuid: SCAN_UUID,
      status: 'PROCESSING',
      stage: 3,
      photosCount: 64,
      failureReason: null,
      glbUrl: null,
      usdzUrl: null,
      sizeBytes: null,
    });
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer owner-access-token');
  });

  it.each([
    ['NOT_FOUND', 404],
    ['UNAUTHENTICATED', 401],
    ['FORBIDDEN', 403],
    ['BAD_REQUEST', 404],
    ['INTERNAL_SERVER_ERROR', 500],
  ])('maps the API %s to %s without its message', async (code, status) => {
    mockGraphQL(graphQLError(code));

    const response = await callRoute();

    expect(response.status).toBe(status);
    expect(JSON.stringify(await response.json())).not.toContain(SCAN_UUID);
  });

  it('answers 502 when the API cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    expect((await callRoute()).status).toBe(502);
  });

  it('answers 404 for a malformed uuid without calling the API', async () => {
    const fetchMock = mockGraphQL({ data: { myDishScan: FULL_SCAN } });

    expect((await callRoute({ uuid: 'nope' })).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a cross-site request', async () => {
    const fetchMock = mockGraphQL({ data: { myDishScan: FULL_SCAN } });

    expect((await callRoute({ headers: { 'sec-fetch-site': 'cross-site' } })).status).toBe(403);
    expect((await callRoute({ headers: { origin: 'https://evil.example' } })).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
