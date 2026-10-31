import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startStatusPolling, STATUS_POLL_INTERVAL_MS, type StatusPollHandlers } from './scan-status-poller';

const SCAN_UUID = '1f2e3d4c-5b6a-4798-8a7b-6c5d4e3f2a1b';
const SNAPSHOT = { uuid: SCAN_UUID, status: 'PROCESSING', stage: 2 };

type FakeDocument = EventTarget & { visibilityState: DocumentVisibilityState };

const buildHandlers = () =>
  ({
    onSnapshot: vi.fn<StatusPollHandlers['onSnapshot']>(),
    onOffline: vi.fn<StatusPollHandlers['onOffline']>(),
    onUnauthorized: vi.fn<StatusPollHandlers['onUnauthorized']>(),
    onGone: vi.fn<StatusPollHandlers['onGone']>(),
  }) satisfies StatusPollHandlers;

describe('scan status poller', () => {
  let fakeDocument: FakeDocument;
  let fetchMock: ReturnType<typeof vi.fn>;

  const answer = (status: number, body: unknown = SNAPSHOT) =>
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

  const nextTick = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(STATUS_POLL_INTERVAL_MS);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    fakeDocument = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
    fetchMock = vi.fn();
    vi.stubGlobal('document', fakeDocument);
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('polls every 5 s and hands each snapshot over', async () => {
    answer(200);
    const handlers = buildHandlers();
    const stop = startStatusPolling(SCAN_UUID, handlers);

    await nextTick();
    await nextTick();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(handlers.onSnapshot).toHaveBeenCalledWith(SNAPSHOT);
    stop();
  });

  it.each([
    [401, 'onUnauthorized'],
    [404, 'onGone'],
  ] as const)('stops polling on %i', async (status, handler) => {
    answer(status);
    const handlers = buildHandlers();
    startStatusPolling(SCAN_UUID, handlers);

    await nextTick();
    await nextTick();
    await nextTick();

    expect(handlers[handler]).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps polling while offline and says so', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    answer(200);
    const handlers = buildHandlers();
    const stop = startStatusPolling(SCAN_UUID, handlers);

    await nextTick();
    await nextTick();

    expect(handlers.onOffline).toHaveBeenNthCalledWith(1, true);
    expect(handlers.onOffline).toHaveBeenLastCalledWith(false);
    stop();
  });

  it('pauses while the tab is hidden and refreshes at once when it is visible again', async () => {
    answer(200);
    const handlers = buildHandlers();
    const stop = startStatusPolling(SCAN_UUID, handlers);

    fakeDocument.visibilityState = 'hidden';
    fakeDocument.dispatchEvent(new Event('visibilitychange'));
    await nextTick();
    await nextTick();
    expect(fetchMock).not.toHaveBeenCalled();

    fakeDocument.visibilityState = 'visible';
    fakeDocument.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    stop();
  });

  it('aborts the request in flight on stop and ignores its answer', async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return new Promise(() => undefined);
    });
    const handlers = buildHandlers();
    const stop = startStatusPolling(SCAN_UUID, handlers);
    await nextTick();

    stop();

    expect(signal?.aborted).toBe(true);
    await nextTick();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(handlers.onSnapshot).not.toHaveBeenCalled();
  });
});
