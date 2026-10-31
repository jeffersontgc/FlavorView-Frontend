import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionError } from 'astro:actions';
import { createCookieJar } from './cookie-jar.test-helper';
import { requireRoot } from './require-root';
import type { MeUser } from './session-guard';

const sessionApiMock = vi.hoisted(() => ({
  fetchMe: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('./session-api', () => ({ sessionApi: sessionApiMock }));

const ROOT_USER: MeUser = {
  uuid: 'root-uuid',
  firstName: 'Root',
  lastName: 'User',
  email: 'root@flavorview.test',
  role: { value: 'ROOT' },
};
const OWNER_USER: MeUser = { ...ROOT_USER, uuid: 'owner-uuid', role: { value: 'OWNER' } };
const SESSION_COOKIES = { fv_console_at: 'access', fv_console_rt: 'refresh' };

const rejectionOf = (promise: Promise<unknown>) => promise.then(() => undefined, (error: unknown) => error);

beforeEach(() => {
  vi.resetAllMocks();
  sessionApiMock.signOut.mockResolvedValue(undefined);
});

describe('requireRoot', () => {
  it('returns the root user', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);
    const { cookies } = createCookieJar(SESSION_COOKIES);

    await expect(requireRoot({ cookies })).resolves.toEqual(ROOT_USER);
  });

  it('rejects an owner', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);
    const { store, cookies } = createCookieJar(SESSION_COOKIES);

    const error = await rejectionOf(requireRoot({ cookies }));

    expect(error).toBeInstanceOf(ActionError);
    expect((error as ActionError).code).toBe('FORBIDDEN');
    expect(sessionApiMock.signOut).toHaveBeenCalledWith('access');
    expect(store.size).toBe(0);
  });

  it('rejects a missing session', async () => {
    const { cookies } = createCookieJar();

    const error = await rejectionOf(requireRoot({ cookies }));

    expect(error).toBeInstanceOf(ActionError);
    expect((error as ActionError).code).toBe('UNAUTHORIZED');
    expect(sessionApiMock.fetchMe).not.toHaveBeenCalled();
  });
});
