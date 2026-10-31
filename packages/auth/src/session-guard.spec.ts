import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { closeApiSession, resolveSession, type SessionDeps } from './session-guard';

type TestUser = { uuid: string; role: { value: string } | null };

const OWNER_ROLE = 'OWNER';
const OWNER: TestUser = { uuid: 'owner', role: { value: OWNER_ROLE } };
const ROOT: TestUser = { uuid: 'root', role: { value: 'ROOT' } };
const NO_ROLE: TestUser = { uuid: 'nobody', role: null };
const REFRESHED_COOKIES = [
  'access_token=new-access; Path=/; HttpOnly; SameSite=Lax',
  'refresh_token=new-refresh; Path=/; HttpOnly; SameSite=Lax',
];

const unauthenticated = () => new ApiError('Invalid session', 'UNAUTHENTICATED');

const createDeps = (overrides: Partial<SessionDeps<TestUser>> = {}) => ({
  fetchMe: vi.fn<SessionDeps<TestUser>['fetchMe']>().mockResolvedValue(OWNER),
  refresh: vi.fn<SessionDeps<TestUser>['refresh']>().mockResolvedValue({ setCookies: REFRESHED_COOKIES }),
  signOut: vi.fn<SessionDeps<TestUser>['signOut']>().mockResolvedValue(undefined),
  ...overrides,
});

describe('resolveSession as the owner guard', () => {
  it('allows an owner', async () => {
    const decision = await resolveSession({ accessToken: 'access' }, createDeps(), OWNER_ROLE);

    expect(decision).toEqual({ kind: 'allow', user: OWNER });
  });

  it.each([
    ['a root', ROOT],
    ['a user without a role', NO_ROLE],
  ])('forbids %s and closes its API session', async (_label, user) => {
    const deps = createDeps({ fetchMe: vi.fn<SessionDeps<TestUser>['fetchMe']>().mockResolvedValue(user) });

    const decision = await resolveSession({ accessToken: 'access' }, deps, OWNER_ROLE);

    expect(decision).toEqual({ kind: 'forbidden' });
    expect(deps.signOut).toHaveBeenCalledWith('access');
  });

  it('still forbids when the sign out of the wrong role fails', async () => {
    const deps = createDeps({
      fetchMe: vi.fn<SessionDeps<TestUser>['fetchMe']>().mockResolvedValue(ROOT),
      signOut: vi.fn<SessionDeps<TestUser>['signOut']>().mockRejectedValue(new Error('down')),
    });

    expect(await resolveSession({ accessToken: 'access' }, deps, OWNER_ROLE)).toEqual({ kind: 'forbidden' });
  });

  it('sends a visitor without tokens to login', async () => {
    expect(await resolveSession({}, createDeps(), OWNER_ROLE)).toEqual({ kind: 'login', reason: 'no-session' });
  });

  it('refreshes an expired access token once and hands back the new cookies', async () => {
    const fetchMe = vi.fn<SessionDeps<TestUser>['fetchMe']>().mockRejectedValueOnce(unauthenticated()).mockResolvedValueOnce(OWNER);
    const deps = createDeps({ fetchMe });

    const decision = await resolveSession({ accessToken: 'old', refreshToken: 'refresh' }, deps, OWNER_ROLE);

    expect(decision).toEqual({ kind: 'allow', user: OWNER, setCookies: REFRESHED_COOKIES });
    expect(fetchMe).toHaveBeenLastCalledWith('new-access');
  });

  it('forbids a refreshed session of the wrong role, signing out the new token', async () => {
    const fetchMe = vi.fn<SessionDeps<TestUser>['fetchMe']>().mockRejectedValueOnce(unauthenticated()).mockResolvedValueOnce(ROOT);
    const deps = createDeps({ fetchMe });

    expect(await resolveSession({ accessToken: 'old', refreshToken: 'refresh' }, deps, OWNER_ROLE)).toEqual({ kind: 'forbidden' });
    expect(deps.signOut).toHaveBeenCalledWith('new-access');
  });

  it('sends to login when the refresh is refused or carries no access token', async () => {
    const expiredMe = vi.fn<SessionDeps<TestUser>['fetchMe']>().mockRejectedValue(unauthenticated());
    const refused = createDeps({ fetchMe: expiredMe, refresh: vi.fn<SessionDeps<TestUser>['refresh']>().mockRejectedValue(unauthenticated()) });
    const empty = createDeps({ fetchMe: expiredMe, refresh: vi.fn<SessionDeps<TestUser>['refresh']>().mockResolvedValue({ setCookies: [] }) });

    expect(await resolveSession({ accessToken: 'old', refreshToken: 'r' }, refused, OWNER_ROLE)).toEqual({ kind: 'login', reason: 'expired' });
    expect(await resolveSession({ accessToken: 'old', refreshToken: 'r' }, empty, OWNER_ROLE)).toEqual({ kind: 'login', reason: 'expired' });
  });

  it('sends to login with an expired access token and no refresh token', async () => {
    const deps = createDeps({ fetchMe: vi.fn<SessionDeps<TestUser>['fetchMe']>().mockRejectedValue(unauthenticated()) });

    expect(await resolveSession({ accessToken: 'old' }, deps, OWNER_ROLE)).toEqual({ kind: 'login', reason: 'expired' });
  });

  it('lets an API outage through as an error instead of logging the owner out', async () => {
    const deps = createDeps({ fetchMe: vi.fn<SessionDeps<TestUser>['fetchMe']>().mockRejectedValue(new ApiError('down', 'NETWORK_ERROR')) });

    await expect(resolveSession({ accessToken: 'access', refreshToken: 'r' }, deps, OWNER_ROLE)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(deps.refresh).not.toHaveBeenCalled();
  });
});

describe('closeApiSession', () => {
  it('signs out with the access token', async () => {
    const deps = createDeps();

    await closeApiSession({ accessToken: 'access', refreshToken: 'r' }, deps);

    expect(deps.signOut).toHaveBeenCalledTimes(1);
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it('refreshes once to sign out when the access token already expired', async () => {
    const signOut = vi.fn<SessionDeps<TestUser>['signOut']>().mockRejectedValueOnce(unauthenticated()).mockResolvedValueOnce(undefined);
    const deps = createDeps({ signOut });

    await closeApiSession({ accessToken: 'old', refreshToken: 'r' }, deps);

    expect(signOut).toHaveBeenLastCalledWith('new-access');
  });

  it('reports an outage instead of pretending the session closed', async () => {
    const deps = createDeps({ signOut: vi.fn<SessionDeps<TestUser>['signOut']>().mockRejectedValue(new ApiError('down', 'NETWORK_ERROR')) });

    await expect(closeApiSession({ accessToken: 'access' }, deps)).rejects.toBeInstanceOf(ApiError);
  });
});
