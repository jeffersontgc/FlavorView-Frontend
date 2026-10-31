import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'graphql';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { requestGraphQL } from './api-client';
import { buildForwardedClient, buildForwardingHeaders, INTERNAL_CALL_HEADERS, runForClient } from './forwarded-client';

const API_URL = 'http://localhost:3000/graphql';
const SECRET = 'test-internal-secret-0123456789abcdef';
const PingDocument = parse('query Ping { ping }') as TypedDocumentNode<{ ping: string }, Record<string, never>>;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('forwarded client', () => {
  it('adds the end user IP and the shared secret to every API call made for the request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { ping: 'pong' } })));
    vi.stubGlobal('fetch', fetchMock);
    const client = buildForwardedClient(() => '203.0.113.7', SECRET);

    await runForClient(client, () => requestGraphQL(PingDocument, {}, { apiUrl: API_URL }));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers[INTERNAL_CALL_HEADERS.SECRET]).toBe(SECRET);
    expect(headers[INTERNAL_CALL_HEADERS.FORWARDED_FOR]).toBe('203.0.113.7');
  });

  it('keeps two concurrent requests apart', async () => {
    const seen = await Promise.all(
      ['198.51.100.1', '198.51.100.2'].map((ip) =>
        runForClient(buildForwardedClient(() => ip, SECRET), async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          return buildForwardingHeaders()[INTERNAL_CALL_HEADERS.FORWARDED_FOR];
        }),
      ),
    );

    expect(seen).toEqual(['198.51.100.1', '198.51.100.2']);
  });

  it('sends nothing without a configured secret, an address, or outside a request', () => {
    expect(buildForwardedClient(() => '203.0.113.7', undefined)).toBeUndefined();
    expect(
      buildForwardedClient(() => {
        throw new Error('no address');
      }, SECRET),
    ).toBeUndefined();
    expect(runForClient(undefined, buildForwardingHeaders)).toEqual({});
    expect(buildForwardingHeaders()).toEqual({});
  });
});
