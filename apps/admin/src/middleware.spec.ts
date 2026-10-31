import type { APIContext, MiddlewareNext } from 'astro';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

const ORIGIN = 'http://localhost:4324';
const SESSION_COOKIES = { fv_admin_at: 'access', fv_admin_rt: 'refresh' };
const OWNER_USER: MeUser = {
  uuid: 'owner-uuid',
  firstName: 'Ana',
  lastName: 'Dueña',
  email: 'ana@restaurante.test',
  role: { value: 'OWNER' },
};
const ROOT_USER: MeUser = { ...OWNER_USER, uuid: 'root-uuid', role: { value: 'ROOT' } };

const redirectTo = (location: string): Response => new Response(null, { status: 302, headers: { Location: location } });

const runMiddleware = async (path: string, initialCookies: Record<string, string> = {}, method = 'GET') => {
  const { store, cookies } = createCookieJar(initialCookies);
  const locals = {} as App.Locals;
  const context = {
    url: new URL(path, ORIGIN),
    request: new Request(new URL(path, ORIGIN), { method }),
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

describe('admin middleware', () => {
  it('lets the login page through without a session', async () => {
    const { response, next } = await runMiddleware('/login');

    expect(next).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });

  it('renders a page for an owner, with the user in locals', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);

    const { response, next, locals } = await runMiddleware('/menu', SESSION_COOKIES);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(locals.user).toEqual(OWNER_USER);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('sends a signed-out visitor to login with the page to come back to', async () => {
    const { response, next } = await runMiddleware('/menu?plato=x');

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/login?next=%2Fmenu%3Fplato%3Dx');
  });

  it('refuses a root user, signs it out and clears the panel cookies', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);

    const { response, next, store } = await runMiddleware('/menu', SESSION_COOKIES);

    expect(next).not.toHaveBeenCalled();
    expect(response.headers.get('Location')).toBe('/login?error=forbidden');
    expect(sessionApiMock.signOut).toHaveBeenCalledWith('access');
    expect(store.size).toBe(0);
  });

  it('answers 401 JSON, not a redirect, to a signed-out BFF fetch', async () => {
    const { response, next } = await runMiddleware('/api/scans/x/status');

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'UNAUTHENTICATED' });
  });

  it('answers 403 to a BFF fetch by a root user', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);

    const { response, next } = await runMiddleware('/api/scans/x/photos', SESSION_COOKIES, 'POST');

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(403);
  });

  it('lets an owner BFF fetch through to the route', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);

    const { response, next } = await runMiddleware('/api/scans/x/status', SESSION_COOKIES);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });

  it('sends an owner whose session expired and cannot refresh back to login', async () => {
    sessionApiMock.fetchMe.mockRejectedValue(new ApiError('Invalid session', 'UNAUTHENTICATED'));
    sessionApiMock.refresh.mockRejectedValue(new ApiError('Invalid session', 'UNAUTHENTICATED'));

    const { response, store } = await runMiddleware('/menu', SESSION_COOKIES);

    expect(response.headers.get('Location')).toBe('/login?next=%2Fmenu');
    expect(store.size).toBe(0);
  });

  it('refuses to render when the API cannot confirm the session, keeping the cookies', async () => {
    sessionApiMock.fetchMe.mockRejectedValue(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'));

    const { response, next, store } = await runMiddleware('/menu', SESSION_COOKIES);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toBe(503);
    expect(store.size).toBe(2);
  });
});
