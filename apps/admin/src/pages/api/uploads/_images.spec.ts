import type { APIContext } from 'astro';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_UPLOAD_BODY_BYTES } from '@flavorview/utils/image-upload';
import { createCookieJar } from '../../../lib/auth/cookie-jar.test-helper';
import { POST } from './images';

const ORIGIN = 'http://localhost:4324';
const SESSION_COOKIES = { fv_admin_at: 'owner-access-token', fv_admin_rt: 'owner-refresh-token' };

type RouteInput = { body?: BodyInit | null; headers?: Record<string, string>; cookies?: Record<string, string> };

const multipartRequestInit = async (): Promise<{ body: ArrayBuffer; contentType: string }> => {
  const form = new FormData();
  form.append('kind', 'dish');
  form.append('file', new Blob([new Uint8Array(4096)], { type: 'image/webp' }), 'image.webp');
  const encoded = new Response(form);
  return { body: await encoded.arrayBuffer(), contentType: encoded.headers.get('content-type') ?? '' };
};

const callRoute = async ({ body, headers = {}, cookies = SESSION_COOKIES }: RouteInput): Promise<Response> => {
  const url = new URL('/api/uploads/images', ORIGIN);
  const request = new Request(url, { method: 'POST', headers, body, duplex: 'half' } as RequestInit & { duplex: 'half' });
  const context = { request, url, params: {}, cookies: createCookieJar(cookies).cookies } as unknown as APIContext;
  return POST(context);
};

const sameOriginMultipart = async (overrides: Partial<RouteInput> = {}): Promise<Response> => {
  const { body, contentType } = await multipartRequestInit();
  return callRoute({ body, headers: { origin: ORIGIN, 'content-type': contentType }, ...overrides });
};

const mockApi = (answer: () => Response) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    await new Response(init?.body ?? null).arrayBuffer();
    return answer();
  });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/uploads/images', () => {
  it('streams the cropped image to the API as the owner, fields untouched', async () => {
    let forwarded: { url: string; headers: Headers; form: FormData } | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const headers = new Headers(init?.headers);
      const form = await new Response(init?.body ?? null, { headers: { 'content-type': headers.get('content-type') ?? '' } }).formData();
      forwarded = { url: String(url), headers, form };
      return Response.json({ url: 'https://files.example/r/dish/a.webp', width: 1600, height: 1200, kind: 'dish' }, { status: 201 });
    });

    const response = await sameOriginMultipart();

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ width: 1600, height: 1200 });
    expect(forwarded?.url).toMatch(/\/uploads\/images$/);
    expect(forwarded?.headers.get('authorization')).toBe('Bearer owner-access-token');
    expect(forwarded?.form.get('kind')).toBe('dish');
    expect((forwarded?.form.get('file') as Blob).size).toBe(4096);
  });

  it('rejects a cross-origin request without calling the API', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));
    const { body, contentType } = await multipartRequestInit();

    const response = await callRoute({ body, headers: { origin: 'https://evil.example', 'content-type': contentType } });

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 401 without a session', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));

    expect((await sameOriginMultipart({ cookies: {} })).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 413 above the body cap, before calling the API', async () => {
    const fetchMock = mockApi(() => new Response(null, { status: 201 }));

    const response = await callRoute({
      body: new Uint8Array(16),
      headers: {
        origin: ORIGIN,
        'content-type': 'multipart/form-data; boundary=x',
        'content-length': String(MAX_IMAGE_UPLOAD_BODY_BYTES + 1),
      },
    });

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'BAD_REQUEST'],
    [403, 'FORBIDDEN'],
    [415, 'UNSUPPORTED_MEDIA_TYPE'],
    [422, 'UNPROCESSABLE'],
    [429, 'TOO_MANY_REQUESTS'],
  ] as const)('passes an API %s through as %s, without the raw message', async (status, error) => {
    mockApi(() => Response.json({ message: 'Owners can only upload images for their own restaurant' }, { status }));

    const response = await sameOriginMultipart();

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
  });
});
