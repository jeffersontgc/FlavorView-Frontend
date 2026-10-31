import { ActionError } from 'astro:actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { createCookieJar } from '../lib/auth/cookie-jar.test-helper';
import type { MeUser } from '../lib/auth/session-guard';
import { FLASH_COOKIE } from '../lib/flash';
import { FORM_ERROR_MESSAGES } from '../lib/form-errors';
import { auth } from './auth';
import { owners } from './owners';
import { restaurants } from './restaurants';

const sessionApiMock = vi.hoisted(() => ({
  fetchMe: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('../lib/auth/session-api', () => ({ sessionApi: sessionApiMock }));

const ORIGIN = 'http://localhost:4322';
const RESTAURANT_UUID = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e';
const ROOT_COOKIES = { fv_console_at: 'access', fv_console_rt: 'refresh' };
const ROOT_USER: MeUser = { uuid: 'r', firstName: 'Root', lastName: 'User', email: 'root@fv.test', role: { value: 'ROOT' } };
const OWNER_USER: MeUser = { ...ROOT_USER, role: { value: 'OWNER' } };

const RESTAURANT_FIELDS = {
  uuid: RESTAURANT_UUID,
  name: 'La Terraza',
  currency: 'NIO',
  supportedCurrencies: ['NIO', 'USD'],
  exchangeRate: '36.62',
};

type FormAction = { orThrow: (input: FormData) => Promise<unknown> };

const formWith = (fields: Record<string, string | string[]>): FormData => {
  const formData = new FormData();
  Object.entries(fields).forEach(([name, value]) => [value].flat().forEach((entry) => formData.append(name, entry)));
  return formData;
};

const callAction = (action: FormAction, fields: Record<string, string | string[]>, cookies: Record<string, string> = ROOT_COOKIES) => {
  const jar = createCookieJar(cookies);
  const url = new URL('/restaurants', ORIGIN);
  const context = { request: new Request(url, { method: 'POST' }), url, cookies: jar.cookies };
  const result = action.orThrow.call(context, formWith(fields));
  return { result, store: jar.store };
};

type Settled = { value?: unknown; error?: unknown };

const settle = (promise: Promise<unknown>): Promise<Settled> => promise.then((value) => ({ value }), (error: unknown) => ({ error }));

const graphQL = (data: unknown) => Response.json({ data });
const graphQLError = (message: string, code: string) => Response.json({ data: null, errors: [{ message, extensions: { code } }] });

const sentBody = (fetchMock: ReturnType<typeof vi.spyOn>, call = 0) =>
  JSON.parse(String((fetchMock.mock.calls[call] as [unknown, RequestInit])[1].body)) as { query: string; variables: Record<string, unknown> };

beforeEach(() => {
  vi.resetAllMocks();
  sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);
  sessionApiMock.signOut.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('restaurant and owner actions: guards', () => {
  const GUARDED = [
    ['restaurants.create', restaurants.create],
    ['restaurants.update', restaurants.update],
    ['restaurants.setActive', restaurants.setActive],
    ['restaurants.remove', restaurants.remove],
    ['owners.deactivate', owners.deactivate],
    ['owners.activate', owners.activate],
  ] as const;

  it.each(GUARDED)('%s refuses a signed-out request without calling the API', async (_name, action) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const { error } = await settle(callAction(action, RESTAURANT_FIELDS, {}).result);

    expect((error as ActionError).code).toBe('UNAUTHORIZED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(GUARDED)('%s refuses an owner without calling the API', async (_name, action) => {
    sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const { error } = await settle(callAction(action, RESTAURANT_FIELDS).result);

    expect((error as ActionError).code).toBe('FORBIDDEN');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(GUARDED.slice(1))('%s answers NOT_FOUND for a malformed uuid without calling the API', async (_name, action) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const { error } = await settle(callAction(action, { ...RESTAURANT_FIELDS, uuid: '../x' }).result);

    expect((error as ActionError).code).toBe('NOT_FOUND');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('restaurants.update', () => {
  it('never sends isActive, even when the form carries one (I1 regression)', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQL({ updateRestaurant: { uuid: RESTAURANT_UUID } }));

    const { result, store } = callAction(restaurants.update, { ...RESTAURANT_FIELDS, isActive: 'true', phone: '' });

    expect(await result).toEqual({ ok: true, uuid: RESTAURANT_UUID });
    const { variables } = sentBody(fetchMock);
    expect(variables.args).not.toHaveProperty('isActive');
    expect(variables.args).toMatchObject({ phone: null, exchangeRate: 36.62 });
    expect(store.get(FLASH_COOKIE)?.value).toBe('restaurantUpdated');
  });

  it('refuses an emptied exchange rate without calling the API (I2 regression)', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const { result, store } = callAction(restaurants.update, { ...RESTAURANT_FIELDS, exchangeRate: '' });

    expect(await result).toMatchObject({ ok: false, fieldErrors: { exchangeRate: expect.any(String) } });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.has(FLASH_COOKIE)).toBe(false);
  });

  it('puts a taken slug under its field', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQLError('Slug already in use by another restaurant', 'CONFLICT'));

    expect(await callAction(restaurants.update, { ...RESTAURANT_FIELDS, slug: 'otra' }).result).toEqual({
      ok: false,
      fieldErrors: { slug: FORM_ERROR_MESSAGES.SLUG_TAKEN },
    });
  });
});

describe('restaurants.create', () => {
  const OWNER_FIELDS = { 'owner.firstName': 'Ana', 'owner.lastName': 'López', 'owner.email': 'ana@r.test', 'owner.password': 'Segura12345A' };

  it('creates the restaurant with its owner and sets the flash', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQL({ createRestaurant: { uuid: RESTAURANT_UUID } }));

    const { result, store } = callAction(restaurants.create, { ...RESTAURANT_FIELDS, ...OWNER_FIELDS });

    expect(await result).toEqual({ ok: true, uuid: RESTAURANT_UUID });
    expect(store.get(FLASH_COOKIE)?.value).toBe('restaurantCreated');
  });

  it('answers a validation failure without the password and without calling the API', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const failure = await callAction(restaurants.create, { ...RESTAURANT_FIELDS, ...OWNER_FIELDS, 'owner.password': 'short' }).result;

    expect(failure).toMatchObject({ ok: false, fieldErrors: { 'owner.password': expect.any(String) } });
    expect(JSON.stringify(failure)).not.toContain('short"');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('puts a taken email under the owner email field', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQLError('Email already in use', 'CONFLICT'));

    expect(await callAction(restaurants.create, { ...RESTAURANT_FIELDS, ...OWNER_FIELDS }).result).toEqual({
      ok: false,
      fieldErrors: { 'owner.email': FORM_ERROR_MESSAGES.EMAIL_TAKEN },
    });
  });
});

describe('restaurants.setActive / remove', () => {
  it.each([
    ['true', true, 'restaurantActivated'],
    ['false', false, 'restaurantDeactivated'],
  ])('sends exactly { isActive: %s }', async (posted, isActive, flash) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQL({ updateRestaurant: { uuid: RESTAURANT_UUID } }));

    const { result, store } = callAction(restaurants.setActive, { uuid: RESTAURANT_UUID, isActive: posted });

    expect(await result).toEqual({ uuid: RESTAURANT_UUID });
    expect(sentBody(fetchMock).variables).toEqual({ uuid: RESTAURANT_UUID, args: { isActive } });
    expect(store.get(FLASH_COOKIE)?.value).toBe(flash);
  });

  it('removes and sets the flash', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQL({ removeRestaurant: true }));

    const { result, store } = callAction(restaurants.remove, { uuid: RESTAURANT_UUID });

    expect(await result).toEqual({ uuid: RESTAURANT_UUID });
    expect(store.get(FLASH_COOKIE)?.value).toBe('restaurantRemoved');
  });

  it('never surfaces a raw API message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQLError('relation "restaurants" does not exist', 'INTERNAL_SERVER_ERROR'));

    const { error } = await settle(callAction(restaurants.remove, { uuid: RESTAURANT_UUID }).result);

    expect(error).toMatchObject({ code: 'INTERNAL_SERVER_ERROR', message: FORM_ERROR_MESSAGES.SAVE_FAILED });
  });
});

describe('owners actions', () => {
  it.each([
    ['deactivate', owners.deactivate, 'DeactivateOwner', 'ownerDeactivated'],
    ['activate', owners.activate, 'ActivateOwner', 'ownerActivated'],
  ] as const)('%s calls its document with the uuid and sets the flash', async (_name, action, operation, flash) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(graphQL({ ok: true }));

    const { result, store } = callAction(action, { uuid: RESTAURANT_UUID });

    expect(await result).toEqual({ uuid: RESTAURANT_UUID });
    expect(sentBody(fetchMock).query).toContain(operation);
    expect(sentBody(fetchMock).variables).toEqual({ uuid: RESTAURANT_UUID });
    expect(store.get(FLASH_COOKIE)?.value).toBe(flash);
  });

  it('maps NOT_FOUND and keeps a network message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(graphQLError('User not found', 'NOT_FOUND')).mockRejectedValueOnce(new TypeError('fetch failed'));

    const notFound = await settle(callAction(owners.deactivate, { uuid: RESTAURANT_UUID }).result);
    const offline = await settle(callAction(owners.deactivate, { uuid: RESTAURANT_UUID }).result);

    expect((notFound.error as ActionError).code).toBe('NOT_FOUND');
    expect((offline.error as ActionError).message).toBe('No se pudo conectar con el servidor');
  });
});

describe('auth actions', () => {
  const SIGN_IN_COOKIES: [string, string][] = [
    ['set-cookie', 'access_token=new-access; Path=/; HttpOnly'],
    ['set-cookie', 'refresh_token=new-refresh; Path=/; HttpOnly'],
  ];
  const signInResponse = () => new Response(JSON.stringify({ data: { signIn: true } }), { headers: [['content-type', 'application/json'], ...SIGN_IN_COOKIES] });
  const CREDENTIALS = { email: 'root@fv.test', password: 'x' };

  it('signs a root in, writes both cookies and sanitizes next', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(signInResponse());

    const { result, store } = callAction(auth.signIn, { ...CREDENTIALS, next: '//evil.com' }, {});

    expect(await result).toEqual({ next: '/' });
    expect(store.get('fv_console_at')?.value).toBe('new-access');
    expect(store.get('fv_console_rt')?.value).toBe('new-refresh');
  });

  it('refuses an owner with FORBIDDEN and writes no console cookie', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(signInResponse());

    const { result, store } = callAction(auth.signIn, CREDENTIALS, {});

    expect(((await settle(result)).error as ActionError).code).toBe('FORBIDDEN');
    expect(store.size).toBe(0);
  });

  it('answers SERVICE_UNAVAILABLE when the API is down', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    expect(((await settle(callAction(auth.signIn, CREDENTIALS, {}).result)).error as ActionError).code).toBe('SERVICE_UNAVAILABLE');
  });

  it('clears the cookies on sign out even when the API cannot close the session', async () => {
    sessionApiMock.signOut.mockRejectedValue(new ApiError('down', 'NETWORK_ERROR'));

    const { result, store } = callAction(auth.signOut, {});

    expect(((await settle(result)).error as ActionError).code).toBe('SERVICE_UNAVAILABLE');
    expect(store.size).toBe(0);
  });
});
