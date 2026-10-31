import { ActionError, isInputError } from 'astro:actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCookieJar } from '../lib/auth/cookie-jar.test-helper';
import type { MeUser } from '../lib/auth/session-guard';
import { SCAN_ERROR_MESSAGES } from '../lib/scans/scan-errors';
import { buildScan } from '../lib/scans/scan.test-helper';
import { scans } from './scans';

const sessionApiMock = vi.hoisted(() => ({
  fetchMe: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('../lib/auth/session-api', () => ({ sessionApi: sessionApiMock }));

const ORIGIN = 'http://localhost:4324';
const DISH_UUID = '7d6c5b4a-3f2e-4d1c-9b0a-8f7e6d5c4b3a';
const SCAN = buildScan('CAPTURING');
const OWNER_USER: MeUser = { uuid: 'o', firstName: 'Ana', lastName: 'López', email: 'ana@r.test', role: { value: 'OWNER' } };
const ROOT_USER: MeUser = { ...OWNER_USER, role: { value: 'ROOT' } };

type ActionLike<TInput> = { orThrow: (input: TInput) => Promise<unknown> };

const buildContext = (headers: Record<string, string> = { origin: ORIGIN }) => {
  const url = new URL('/_actions/scans.start', ORIGIN);
  return { request: new Request(url, { method: 'POST', headers }), url, cookies: createCookieJar({ fv_admin_at: 'access' }).cookies };
};

// Runs the real action (input schema + handler) the way Astro does for a POST
const callAction = <TInput>(action: ActionLike<TInput>, input: TInput, headers?: Record<string, string>) =>
  action.orThrow.call(buildContext(headers), input);

const rejectionOf = (promise: Promise<unknown>) => promise.then(() => undefined, (error: unknown) => error);

const graphQLData = (field: string, value: unknown) => Response.json({ data: { [field]: value } });
const graphQLError = (code: string) => Response.json({ data: null, errors: [{ message: `raw ${code} from the API`, extensions: { code } }] });

const mockApi = (...responses: Response[]) => {
  const fetchMock = vi.spyOn(globalThis, 'fetch');
  responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));
  return fetchMock;
};

const sentVariables = (fetchMock: ReturnType<typeof mockApi>, call = 0) =>
  (JSON.parse(String(fetchMock.mock.calls[call]?.[1]?.body)) as { variables: unknown }).variables;

beforeEach(() => {
  vi.resetAllMocks();
  sessionApiMock.fetchMe.mockResolvedValue(OWNER_USER);
  sessionApiMock.signOut.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('scans.start', () => {
  it('answers the slim scan on success', async () => {
    mockApi(graphQLData('startDishScan', SCAN));

    const result = await callAction(scans.start, { dishUuid: DISH_UUID });

    expect(result).toEqual({
      ok: true,
      scan: { uuid: SCAN.uuid, status: 'CAPTURING', stage: 1, photosCount: 64, failureReason: null, glbUrl: null, usdzUrl: null, sizeBytes: null },
    });
  });

  it('answers the same active scan when started twice (two taps or two tabs)', async () => {
    mockApi(graphQLData('startDishScan', SCAN), graphQLData('startDishScan', SCAN));

    const [first, second] = await Promise.all([callAction(scans.start, { dishUuid: DISH_UUID }), callAction(scans.start, { dishUuid: DISH_UUID })]);

    expect(first).toEqual(second);
  });

  it('refuses a malformed dish uuid before calling the API', async () => {
    const fetchMock = mockApi();

    const error = await rejectionOf(callAction(scans.start, { dishUuid: 'x' }));

    expect(isInputError(error)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a cross-origin call and one without an origin', async () => {
    const fetchMock = mockApi();

    const foreign = await rejectionOf(callAction(scans.start, { dishUuid: DISH_UUID }, { origin: 'https://evil.example' }));
    const missing = await rejectionOf(callAction(scans.start, { dishUuid: DISH_UUID }, {}));

    expect((foreign as ActionError).code).toBe('FORBIDDEN');
    expect((missing as ActionError).code).toBe('FORBIDDEN');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sessionApiMock.fetchMe).not.toHaveBeenCalled();
  });

  it('refuses a root session', async () => {
    sessionApiMock.fetchMe.mockResolvedValue(ROOT_USER);
    const fetchMock = mockApi();

    const error = await rejectionOf(callAction(scans.start, { dishUuid: DISH_UUID }));

    expect((error as ActionError).code).toBe('FORBIDDEN');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a signed-out request', async () => {
    const context = { ...buildContext(), cookies: createCookieJar().cookies };

    const error = await rejectionOf(scans.start.orThrow.call(context, { dishUuid: DISH_UUID }));

    expect((error as ActionError).code).toBe('UNAUTHORIZED');
  });

  it.each(['AR_INACTIVE', 'AR_LIMIT_REACHED', 'DISH_SCAN_LIMIT', 'NOT_FOUND'] as const)('answers ok:false with the copy of %s', async (code) => {
    mockApi(graphQLError(code));

    expect(await callAction(scans.start, { dishUuid: DISH_UUID })).toEqual({ ok: false, code, message: SCAN_ERROR_MESSAGES[code] });
  });
});

describe('scans.submit', () => {
  const VALID = { uuid: SCAN.uuid, plateDiameterCm: 27, coverage: 92 };

  it('sends the diameter and the coverage', async () => {
    const fetchMock = mockApi(graphQLData('submitDishScan', { ...SCAN, status: 'QUEUED' }));

    const result = await callAction(scans.submit, VALID);

    expect(result).toMatchObject({ ok: true, scan: { status: 'QUEUED' } });
    expect(sentVariables(fetchMock)).toEqual({ uuid: SCAN.uuid, args: { plateDiameterCm: 27, coverage: 92 } });
  });

  it.each([
    { plateDiameterCm: 9.9 },
    { plateDiameterCm: 60.1 },
    { coverage: -1 },
    { coverage: 101 },
    { uuid: 'nope' },
  ])('refuses %o before calling the API', async (overrides) => {
    const fetchMock = mockApi();

    expect(isInputError(await rejectionOf(callAction(scans.submit, { ...VALID, ...overrides })))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    { plateDiameterCm: 10, coverage: 0 },
    { plateDiameterCm: 60, coverage: 100 },
  ])('accepts the bounds %o', async (bounds) => {
    mockApi(graphQLData('submitDishScan', SCAN));

    expect(await callAction(scans.submit, { ...VALID, ...bounds })).toMatchObject({ ok: true });
  });

  it.each(['NOT_ENOUGH_PHOTOS', 'DISH_SCAN_NOT_SUBMITTABLE', 'AR_LIMIT_REACHED'] as const)('answers ok:false for %s', async (code) => {
    mockApi(graphQLError(code));

    expect(await callAction(scans.submit, VALID)).toEqual({ ok: false, code, message: SCAN_ERROR_MESSAGES[code] });
  });
});

describe('scans.apply / scans.discard', () => {
  it('applies a ready scan', async () => {
    mockApi(graphQLData('applyDishScan', { ...SCAN, status: 'APPLIED' }));

    expect(await callAction(scans.apply, { uuid: SCAN.uuid })).toMatchObject({ ok: true, scan: { status: 'APPLIED' } });
  });

  it("answers NOT_FOUND for another owner's scan", async () => {
    mockApi(graphQLError('NOT_FOUND'));

    expect(await callAction(scans.discard, { uuid: SCAN.uuid })).toEqual({ ok: false, code: 'NOT_FOUND', message: SCAN_ERROR_MESSAGES.NOT_FOUND });
  });

  it('keeps the network message when the API is down', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    expect(await callAction(scans.apply, { uuid: SCAN.uuid })).toEqual({ ok: false, code: 'NETWORK_ERROR', message: 'No se pudo conectar con el servidor' });
  });
});
