import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPublicMenu } from './load-public-menu';
import { buildDish, buildMenu } from './test-data/public-menu';

const API_URL = 'http://api.test/graphql';
const CLIENT_ADDRESS = '203.0.113.7';

vi.mock('astro:env/server', () => ({ FLAVORVIEW_API_URL: 'http://api.test/graphql', FLAVORVIEW_INTERNAL_SECRET: 'secret' }));

const readClientAddress = (): string => CLIENT_ADDRESS;

// A dish as an API without the gallery answers it (no imageUrls)
const buildDishWithoutGallery = () => {
  const { imageUrls: _imageUrls, ...dish } = buildDish();
  return dish;
};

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

  it('falls back to one photo per dish when the API does not know the gallery yet', async () => {
    const photo = 'https://cdn.example.com/coca.jpg';
    const legacyMenu = buildMenu();
    const [section] = legacyMenu.categories;
    const dishes = [
      { ...buildDishWithoutGallery(), imageUrl: photo },
      { ...buildDishWithoutGallery(), slug: 'sin-foto', imageUrl: null },
    ];
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(
          { errors: [{ message: 'Cannot query field "imageUrls" on type "PublicMenuDish".', extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }] },
          400,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { publicMenu: { ...legacyMenu, categories: [{ ...section, dishes }] } } }));

    const result = await loadPublicMenu('la-casona', readClientAddress);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.kind === 'menu' && result.menu.categories[0]?.dishes.map((dish) => dish.imageUrls)).toEqual([[photo], []]);
  });

  it('does not retry on any other API error', async () => {
    fetchMock.mockResolvedValueOnce(graphqlError('TOO_MANY_REQUESTS', 429));

    await expect(loadPublicMenu('la-casona', readClientAddress)).resolves.toEqual({ kind: 'error' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
