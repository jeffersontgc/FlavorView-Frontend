import type { APIContext } from 'astro';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCookieJar } from '../../../../lib/auth/cookie-jar.test-helper';
import { MAX_PHOTO_BODY_BYTES } from '../../../../lib/scans/scan-constants';
import { POST } from './photos';

const ORIGIN = 'http://localhost:4324';
const SCAN_UUID = '1f2e3d4c-5b6a-4798-8a7b-6c5d4e3f2a1b';
const SESSION_COOKIES = { fv_admin_at: 'owner-access-token', fv_admin_rt: 'owner-refresh-token' };

type RouteInput = {
  uuid?: string;
  body?: BodyInit | null;
  headers?: Record<string, string>;
  cookies?: Record<string, string>;
};

const buildPhotoForm = (): FormData => {
  const form = new FormData();
  form.append('photo', new Blob([new Uint8Array(2048)], { type: 'image/jpeg' }), '12.jpg');
  form.append('index', '12');
  form.append('ring', 'mid');
  return form;
};

// A real multipart request body, as the browser sends it
const multipartRequestInit = async (): Promise<{ body: ArrayBuffer; contentType: string }> => {
  const encoded = new Response(buildPhotoForm());
  return { body: await encoded.arrayBuffer(), contentType: encoded.headers.get('content-type') ?? '' };
};

const callRoute = async ({ uuid = SCAN_UUID, body, headers = {}, cookies = SESSION_COOKIES }: RouteInput): Promise<Response> => {
  const url = new URL(`/api/scans/${uuid}/photos`, ORIGIN);
  const request = new Request(url, { method: 'POST', headers, body, duplex: 'half' } as RequestInit & { duplex: 'half' });
  const context = { request, url, params: { uuid }, cookies: createCookieJar(cookies).cookies } as unknown as APIContext;
  return POST(context);
};

const sameOriginMultipart = async (overrides: Partial<RouteInput> = {}): Promise<Response> => {
  const { body, contentType } = await multipartRequestInit();
  return callRoute({ body, headers: { origin: ORIGIN, 'content-type': contentType }, ...overrides });
};

// The API stand-in reads the streamed body like the real fetch does
const mockApi = (answer: () => Response) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    try {
      await new Response(init?.body ?? null).arrayBuffer();
    } catch (error) {
      throw new TypeError('fetch failed', { cause: error });
    }
    return answer();
  });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/scans/[uuid]/photos', () => {
  it('relays the photo to the API as the owner, with index and ring untouched', async () => {
    let forwarded: { url: string; headers: Headers; form: FormData } | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const headers = new Headers(init?.headers);
      const form = await new Response(init?.body ?? null, { headers: { 'content-type': headers.get('content-type') ?? '' } }).formData();
      forwarded = { url: String(url), headers, form };
      return Response.json({ index: 12, ring: 'mid', photosCount: 13 }, { status: 201 });
    });

    const response = await sameOriginMultipart();

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ index: 12, ring: 'mid', photosCount: 13 });
    expect(forwarded?.url).toMatch(new RegExp(`/dish-scans/${SCAN_UUID}/photos$`));
    expect(forwarded?.headers.get('authorization')).toBe('Bearer owner-access-token');
    expect(forwarded?.headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=/);
    expect(forwarded?.form.get('index')).toBe('12');
    expect(forwarded?.form.get('ring')).toBe('mid');
    expect((forwarded?.form.get('photo') as Blob).size).toBe(2048);
  });

  it('rejects a cross-origin request without calling the API', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));
    const { body, contentType } = await multipartRequestInit();

    const response = await callRoute({ body, headers: { origin: 'https://evil.example', 'content-type': contentType } });

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a request that states no origin', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));
    const { body, contentType } = await multipartRequestInit();

    expect((await callRoute({ body, headers: { 'content-type': contentType } })).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 401 without an access token', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));

    const response = await sameOriginMultipart({ cookies: {} });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'UNAUTHENTICATED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 404 for a malformed uuid without calling the API', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));

    expect((await sameOriginMultipart({ uuid: 'not-a-uuid' })).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an oversize body from its Content-Length before calling the API', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));

    const response = await callRoute({
      body: new Uint8Array(16),
      headers: { origin: ORIGIN, 'content-type': 'multipart/form-data; boundary=x', 'content-length': String(MAX_PHOTO_BODY_BYTES + 1) },
    });

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('cuts a chunked body that goes past the cap', async () => {
    mockApi(() => new Response(null, { status: 201 }));
    const chunk = new Uint8Array(1024 * 1024);
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull: (controller) => {
        sent += chunk.byteLength;
        if (sent > MAX_PHOTO_BODY_BYTES * 2) controller.close();
        else controller.enqueue(chunk);
      },
    });

    const response = await callRoute({ body: endless, headers: { origin: ORIGIN, 'content-type': 'multipart/form-data; boundary=x' } });

    expect(response.status).toBe(413);
    expect(sent).toBeLessThanOrEqual(MAX_PHOTO_BODY_BYTES + 2 * chunk.byteLength);
  });

  it('answers 415 for a body that is not multipart', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));

    const response = await callRoute({ body: '{"index":1}', headers: { origin: ORIGIN, 'content-type': 'application/json' } });

    expect(response.status).toBe(415);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'UNAUTHENTICATED'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [413, 'PAYLOAD_TOO_LARGE'],
    [422, 'UNPROCESSABLE'],
    [429, 'TOO_MANY_REQUESTS'],
  ] as const)('passes an API %s through as %s, without the raw API message', async (status, error) => {
    mockApi(() => Response.json({ message: 'Dish scan 42 belongs to restaurant 7' }, { status }));

    const response = await sameOriginMultipart();

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
  });

  it('answers 502 when the API cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    const response = await sameOriginMultipart();

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'UPSTREAM_UNAVAILABLE' });
  });

  it('drains the rest of the upload when the API answers early', async () => {
    let bytesLeftUnread = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      // The API refuses after the first chunk, as a real server can
      const reader = (init?.body as ReadableStream<Uint8Array>).getReader();
      await reader.read();
      reader.releaseLock();
      return Response.json({}, { status: 404 });
    });
    const chunks = [new Uint8Array(1000), new Uint8Array(1000), new Uint8Array(1000)];
    const body = new ReadableStream<Uint8Array>({
      pull: (controller) => {
        const next = chunks.shift();
        if (next) controller.enqueue(next);
        else controller.close();
        bytesLeftUnread = chunks.length;
      },
    });

    const response = await callRoute({ body, headers: { origin: ORIGIN, 'content-type': 'multipart/form-data; boundary=x' } });

    expect(response.status).toBe(404);
    expect(bytesLeftUnread).toBe(0);
  });
});
