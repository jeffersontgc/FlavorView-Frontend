import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'graphql';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { requestGraphQL } from './api-client';
import { ApiError } from './api-error';

const API_URL = 'http://localhost:3000/graphql';
const PingDocument = parse('query Ping { ping }') as TypedDocumentNode<{ ping: string }, Record<string, never>>;

const stubFetch = (response: Response) => {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requestGraphQL', () => {
  it('returns data and the Set-Cookie headers', async () => {
    const headers = new Headers({ 'content-type': 'application/json' });
    headers.append('set-cookie', 'access_token=a; HttpOnly');
    headers.append('set-cookie', 'refresh_token=r; HttpOnly');
    stubFetch(new Response(JSON.stringify({ data: { ping: 'pong' } }), { status: 200, headers }));

    const result = await requestGraphQL(PingDocument, {}, { apiUrl: API_URL });

    expect(result.data).toEqual({ ping: 'pong' });
    expect(result.setCookies).toEqual(['access_token=a; HttpOnly', 'refresh_token=r; HttpOnly']);
  });

  it('throws ApiError with the API code and message for a GraphQL error', async () => {
    const body = { errors: [{ message: 'Email already in use', extensions: { code: 'CONFLICT' } }] };
    stubFetch(new Response(JSON.stringify(body), { status: 200 }));

    const error = await requestGraphQL(PingDocument, {}, { apiUrl: API_URL }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('CONFLICT');
    expect((error as ApiError).message).toBe('Email already in use');
  });

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    const error = await requestGraphQL(PingDocument, {}, { apiUrl: API_URL }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('NETWORK_ERROR');
  });

  it('throws INTERNAL_SERVER_ERROR with the status when the body is not GraphQL JSON', async () => {
    stubFetch(new Response('<html>boom</html>', { status: 502 }));

    const error = await requestGraphQL(PingDocument, {}, { apiUrl: API_URL }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('INTERNAL_SERVER_ERROR');
    expect((error as ApiError).status).toBe(502);
  });

  it('sends Authorization only when accessToken is given', async () => {
    const fetchMock = stubFetch(new Response(JSON.stringify({ data: { ping: 'pong' } })));
    await requestGraphQL(PingDocument, {}, { apiUrl: API_URL, accessToken: 'x' });
    const withToken = fetchMock.mock.calls[0]?.[1].headers as Record<string, string>;
    expect(withToken.authorization).toBe('Bearer x');
    expect(withToken['content-type']).toBe('application/json');

    fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: { ping: 'pong' } })));
    await requestGraphQL(PingDocument, {}, { apiUrl: API_URL, cookieHeader: 'refresh_token=r' });
    const withoutToken = fetchMock.mock.calls[1]?.[1].headers as Record<string, string>;
    expect(withoutToken.authorization).toBeUndefined();
    expect(withoutToken.cookie).toBe('refresh_token=r');
  });
});
