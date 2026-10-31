import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { closeApiSession } from '@flavorview/auth/session-guard';
import { resolveConsoleSession, type MeUser, type SessionDeps } from './session-guard';

const ROOT_USER: MeUser = {
  uuid: 'root-uuid',
  firstName: 'Root',
  lastName: 'User',
  email: 'root@flavorview.test',
  role: { value: 'ROOT' },
};
const OWNER_USER: MeUser = { ...ROOT_USER, uuid: 'owner-uuid', role: { value: 'OWNER' } };
const REFRESHED_COOKIES = [
  'access_token=new-access; Path=/; Expires=Fri, 31 Oct 2036 12:00:00 GMT; HttpOnly; SameSite=Lax',
  'refresh_token=new-refresh; Path=/; Expires=Fri, 07 Nov 2036 12:00:00 GMT; HttpOnly; SameSite=Lax',
];

const unauthenticated = () => new ApiError('Invalid session', 'UNAUTHENTICATED');

const createDeps = (overrides: Partial<SessionDeps> = {}) => ({
  fetchMe: vi.fn<SessionDeps['fetchMe']>().mockResolvedValue(ROOT_USER),
  refresh: vi.fn<SessionDeps['refresh']>().mockResolvedValue({ setCookies: REFRESHED_COOKIES }),
  signOut: vi.fn<SessionDeps['signOut']>().mockResolvedValue(undefined),
  ...overrides,
});

describe('resolveConsoleSession', () => {
  it('sends to login without tokens', async () => {
    const deps = createDeps();

    const decision = await resolveConsoleSession({}, deps);

    expect(decision).toEqual({ kind: 'login', reason: 'no-session' });
    expect(deps.fetchMe).not.toHaveBeenCalled();
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it('refreshes once when me is unauthenticated and allows a root', async () => {
    const fetchMe = vi
      .fn<SessionDeps['fetchMe']>()
      .mockRejectedValueOnce(unauthenticated())
      .mockResolvedValueOnce(ROOT_USER);
    const deps = createDeps({ fetchMe });

    const decision = await resolveConsoleSession({ accessToken: 'old-access', refreshToken: 'old-refresh' }, deps);

    expect(decision).toEqual({ kind: 'allow', user: ROOT_USER, setCookies: REFRESHED_COOKIES });
    expect(deps.refresh).toHaveBeenCalledTimes(1);
    expect(deps.refresh).toHaveBeenCalledWith('old-refresh');
    expect(fetchMe).toHaveBeenLastCalledWith('new-access');
  });

  it('sends to login when the refresh fails', async () => {
    const deps = createDeps({
      fetchMe: vi.fn<SessionDeps['fetchMe']>().mockRejectedValue(unauthenticated()),
      refresh: vi.fn<SessionDeps['refresh']>().mockRejectedValue(unauthenticated()),
    });

    const decision = await resolveConsoleSession({ accessToken: 'old-access', refreshToken: 'old-refresh' }, deps);

    expect(decision).toEqual({ kind: 'login', reason: 'expired' });
    expect(deps.refresh).toHaveBeenCalledTimes(1);
  });

  it('forbids an owner and closes its session', async () => {
    const deps = createDeps({ fetchMe: vi.fn<SessionDeps['fetchMe']>().mockResolvedValue(OWNER_USER) });

    const decision = await resolveConsoleSession({ accessToken: 'owner-access', refreshToken: 'owner-refresh' }, deps);

    expect(decision).toEqual({ kind: 'forbidden' });
    expect(deps.signOut).toHaveBeenCalledWith('owner-access');
  });

  it('allows a root', async () => {
    const deps = createDeps();

    const decision = await resolveConsoleSession({ accessToken: 'root-access', refreshToken: 'root-refresh' }, deps);

    expect(decision).toEqual({ kind: 'allow', user: ROOT_USER });
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it('refreshes when only the refresh token is left', async () => {
    const deps = createDeps();

    const decision = await resolveConsoleSession({ refreshToken: 'old-refresh' }, deps);

    expect(decision).toEqual({ kind: 'allow', user: ROOT_USER, setCookies: REFRESHED_COOKIES });
    expect(deps.fetchMe).toHaveBeenCalledTimes(1);
    expect(deps.fetchMe).toHaveBeenCalledWith('new-access');
  });

  it('sends to login when me still rejects the refreshed token', async () => {
    const deps = createDeps({ fetchMe: vi.fn<SessionDeps['fetchMe']>().mockRejectedValue(unauthenticated()) });

    const decision = await resolveConsoleSession({ accessToken: 'old-access', refreshToken: 'old-refresh' }, deps);

    expect(decision).toEqual({ kind: 'login', reason: 'expired' });
    expect(deps.refresh).toHaveBeenCalledTimes(1);
  });

  it('propagates an API outage instead of deciding', async () => {
    const outage = new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR');
    const deps = createDeps({ fetchMe: vi.fn<SessionDeps['fetchMe']>().mockRejectedValue(outage) });

    await expect(resolveConsoleSession({ accessToken: 'root-access' }, deps)).rejects.toBe(outage);
    expect(deps.refresh).not.toHaveBeenCalled();
  });
});

describe('closeApiSession', () => {
  it('signs out with the access token', async () => {
    const deps = createDeps();

    await closeApiSession({ accessToken: 'root-access', refreshToken: 'root-refresh' }, deps);

    expect(deps.signOut).toHaveBeenCalledWith('root-access');
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it('refreshes an expired access token to close the API session', async () => {
    const signOut = vi.fn<SessionDeps['signOut']>().mockRejectedValueOnce(unauthenticated()).mockResolvedValueOnce();
    const deps = createDeps({ signOut });

    await closeApiSession({ accessToken: 'old-access', refreshToken: 'old-refresh' }, deps);

    expect(deps.refresh).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenLastCalledWith('new-access');
  });
});
