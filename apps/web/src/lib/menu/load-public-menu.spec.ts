import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPublicMenu } from './load-public-menu';
import { buildMenu } from './test-data/public-menu';

const API_URL = 'http://api.test/graphql';
const CLIENT_ADDRESS = '203.0.113.7';

vi.mock('astro:env/server', () => ({ FLAVORVIEW_API_URL: 'http://api.test/graphql', FLAVORVIEW_INTERNAL_SECRET: 'secret' }));

const readClientAddress = (): string => CLIENT_ADDRESS;

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const graphqlError = (code: string, status = 200): Response =>
  jsonResponse({ data: null, errors: [{ message: 'Menu error', extensions: { code } }] }, status);

describe('loadPublicMenu', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns the menu the API answered', async () => {
    const menu = buildMenu({ brandColor: '#F2C94C' });
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { publicMenu: menu } }));

    await expect(loadPublicMenu('la-casona', readClientAddress)).resolves.toEqual({ kind: 'menu', menu });
  });

  it('asks the API for that slug and forwards the diner address with the shared secret', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { publicMenu: buildMenu() } }));
    await loadPublicMenu('la-casona', readClientAddress);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(url).toBe(API_URL);
    expect(JSON.parse(String(init?.body)).variables).toEqual({ slug: 'la-casona' });
    expect(headers.get('x-forwarded-for')).toBe(CLIENT_ADDRESS);
    expect(headers.get('x-fv-internal')).toBe('secret');
  });

  it('maps NOT_FOUND (unknown or deleted slug) to notFound', async () => {
    fetchMock.mockResolvedValueOnce(graphqlError('NOT_FOUND'));
    await expect(loadPublicMenu('nadie', readClientAddress)).resolves.toEqual({ kind: 'notFound' });
  });

  it('maps MENU_UNAVAILABLE (restaurant switched off) to unavailable', async () => {
    fetchMock.mockResolvedValueOnce(graphqlError('MENU_UNAVAILABLE'));
    await expect(loadPublicMenu('la-casona', readClientAddress)).resolves.toEqual({ kind: 'unavailable' });
  });

  it('maps a network failure to error and logs it', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(loadPublicMenu('la-casona', readClientAddress)).resolves.toEqual({ kind: 'error' });
    expect(console.error).toHaveBeenCalled();
  });

  it('maps a 5xx without a GraphQL error to error', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Bad gateway', { status: 502 }));
    await expect(loadPublicMenu('la-casona', readClientAddress)).resolves.toEqual({ kind: 'error' });
  });

  it('maps a rate limit or an unknown API code to error', async () => {
    fetchMock.mockResolvedValueOnce(graphqlError('TOO_MANY_REQUESTS', 429));
    await expect(loadPublicMenu('la-casona', readClientAddress)).resolves.toEqual({ kind: 'error' });
  });
});
