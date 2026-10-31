import { ActionError } from 'astro:actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createCookieJar } from './cookie-jar.test-helper';
import { requireOwner } from './require-owner';
import type { MeUser } from './session-guard';

const sessionApiMock = vi.hoisted(() => ({
  fetchMe: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('./session-api', () => ({ sessionApi: sessionApiMock }));

const OWNER_USER: MeUser = {
  uuid: 'owner-uuid',
  firstName: 'Ana',
  lastName: 'Dueña',
  email: 'ana@restaurante.test',
  role: { value: 'OWNER' },
};
const ROOT_USER: MeUser = { ...OWNER_USER, uuid: 'root-uuid', role: { value: 'ROOT' } };
const SESSION_COOKIES = { fv_admin_at: 'access', fv_admin_rt: 'refresh' };

const rejectionOf = (promise: Promise<unknown>) => promise.then(() => undefined, (error: unknown) => error);

beforeEach(() => {
  vi.resetAllMocks();
  sessionApiMock.signOut.mockResolvedValue(undefined);
});

describe('requireOwner', () => {
  it('returns the owner', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);

    expect(await requireOwner({ cookies: createCookieJar(SESSION_COOKIES).cookies })).toEqual(OWNER_USER);
  });

  it('refuses a signed-out request as UNAUTHORIZED', async () => {
    const error = await rejectionOf(requireOwner({ cookies: createCookieJar().cookies }));

    expect(error).toBeInstanceOf(ActionError);
    expect((error as ActionError).code).toBe('UNAUTHORIZED');
  });

  it('refuses a root as FORBIDDEN and clears the panel cookies', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);
    const { cookies, store } = createCookieJar(SESSION_COOKIES);

    const error = await rejectionOf(requireOwner({ cookies }));

    expect((error as ActionError).code).toBe('FORBIDDEN');
    expect(store.size).toBe(0);
  });
});
