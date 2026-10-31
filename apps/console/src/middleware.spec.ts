import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { APIContext, MiddlewareNext } from 'astro';
import { ApiError } from '@flavorview/utils/api-error';
import { createCookieJar } from './lib/auth/cookie-jar.test-helper';
import type { MeUser } from './lib/auth/session-guard';
import { onRequest } from './middleware';

const sessionApiMock = vi.hoisted(() => ({
  fetchMe: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('./lib/auth/session-api', () => ({ sessionApi: sessionApiMock }));

const ORIGIN = 'http://localhost:4322';
const SESSION_COOKIES = { fv_console_at: 'access', fv_console_rt: 'refresh' };
const ROOT_USER: MeUser = {
  uuid: 'root-uuid',
  firstName: 'Root',
  lastName: 'User',
  email: 'root@flavorview.test',
  role: { value: 'ROOT' },
};
const OWNER_USER: MeUser = { ...ROOT_USER, uuid: 'owner-uuid', role: { value: 'OWNER' } };

const redirectTo = (location: string): Response => new Response(null, { status: 302, headers: { Location: location } });

// Only the members the middleware reads; APIContext has no public constructor
const runMiddleware = async (path: string, initialCookies: Record<string, string> = {}) => {
  const { store, cookies } = createCookieJar(initialCookies);
  const locals: App.Locals = {};
  const context = {
    url: new URL(path, ORIGIN),
    request: new Request(new URL(path, ORIGIN)),
    cookies,
    locals,
    redirect: redirectTo,
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  } as unknown as APIContext;
  const next = vi.fn<MiddlewareNext>().mockResolvedValue(new Response('page'));
  const response = (await onRequest(context, next)) as Response;
  return { response, next, locals, store };
};

beforeEach(() => {
  vi.resetAllMocks();
  sessionApiMock.signOut.mockResolvedValue(undefined);
});

describe('middleware', () => {
  it.each(['/login', '/login/'])('lets %s through without a session', async (path) => {
    const { response, next } = await runMiddleware(path);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(sessionApiMock.fetchMe).not.toHaveBeenCalled();
  });

  it.each(['/login-x', '/loginX', '/_actions/x', '/', '/does-not-exist'])('protects %s', async (path) => {
    const { response, next } = await runMiddleware(path);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toMatch(/^\/login\?next=/);
  });

  it('sends an unauthenticated request to login with the page to come back to', async () => {
    const { response } = await runMiddleware('/restaurants?page=2');

    expect(response.headers.get('Location')).toBe('/login?next=%2Frestaurants%3Fpage%3D2');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('sends an owner to the forbidden message and clears its cookies', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);

    const { response, next, store } = await runMiddleware('/restaurants', SESSION_COOKIES);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/login?error=forbidden');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(sessionApiMock.signOut).toHaveBeenCalledWith('access');
    expect(store.size).toBe(0);
  });

  it('renders the page for a root with the user in locals and no-store', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);

    const { response, next, locals } = await runMiddleware('/restaurants', SESSION_COOKIES);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(locals.user).toEqual(ROOT_USER);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('refuses to render when the API cannot confirm the session', async () => {
    sessionApiMock.fetchMe.mockRejectedValue(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'));

    const { response, next, locals, store } = await runMiddleware('/restaurants', SESSION_COOKIES);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(locals.user).toBeUndefined();
    expect(store.size).toBe(2);
  });

  it('redirects a signed-in root away from the login page', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);

    const { response, next } = await runMiddleware('/login', SESSION_COOKIES);

    expect(next).not.toHaveBeenCalled();
    expect(response.headers.get('Location')).toBe('/');
  });
});
