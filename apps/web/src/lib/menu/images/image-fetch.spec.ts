import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fetchImageSafely } from './image-fetch';

// Every public-looking name resolves to loopback here, as a rebinding attacker would make it
vi.mock('node:dns', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:dns')>();
  return {
    ...original,
    lookup: (_hostname: string, _options: unknown, callback: (error: null, addresses: { address: string; family: number }[]) => void) =>
      callback(null, [{ address: '127.0.0.1', family: 4 }]),
  };
});

const LIMITS = { maxBytes: 1024, timeoutMs: 2000, maxRedirects: 2 };
const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

let server: Server;
let storageBaseUrl = '';

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === '/files/photo.jpg') {
      response.writeHead(200, { 'content-type': 'image/jpeg' });
      response.end(JPEG_BYTES);
    } else if (request.url === '/files/page.html') {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<h1>not an image</h1>');
    } else if (request.url === '/files/logo.svg') {
      response.writeHead(200, { 'content-type': 'image/svg+xml' });
      response.end('<svg/>');
    } else if (request.url === '/files/huge.jpg') {
      response.writeHead(200, { 'content-type': 'image/jpeg' });
      response.end(Buffer.alloc(LIMITS.maxBytes + 1));
    } else if (request.url === '/files/to-internal') {
      response.writeHead(302, { location: '/admin/secret.jpg' });
      response.end();
    } else if (request.url === '/files/to-photo') {
      response.writeHead(301, { location: '/files/photo.jpg' });
      response.end();
    } else {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  storageBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/files`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('SSRF-safe image download', () => {
  it('downloads an image of our storage', async () => {
    const result = await fetchImageSafely(`${storageBaseUrl}/photo.jpg`, storageBaseUrl, LIMITS);
    expect(result).toEqual({ kind: 'image', bytes: JPEG_BYTES });
  });

  it('follows a redirect that stays allowed, and refuses one that leaves the storage', async () => {
    expect((await fetchImageSafely(`${storageBaseUrl}/to-photo`, storageBaseUrl, LIMITS)).kind).toBe('image');
    expect(await fetchImageSafely(`${storageBaseUrl}/to-internal`, storageBaseUrl, LIMITS)).toEqual({ kind: 'error', reason: 'blocked' });
  });

  it('refuses a public name that resolves to an internal address, before connecting', async () => {
    expect(await fetchImageSafely('https://images.example.com/photo.jpg', null, LIMITS)).toEqual({ kind: 'error', reason: 'blocked' });
  });

  it('refuses internal hosts and plain http outright', async () => {
    expect(await fetchImageSafely('https://169.254.169.254/latest/meta-data/', null, LIMITS)).toEqual({ kind: 'error', reason: 'blocked' });
    expect(await fetchImageSafely(`${storageBaseUrl}/photo.jpg`, null, LIMITS)).toEqual({ kind: 'error', reason: 'blocked' });
  });

  it('accepts only raster images, up to the size cap', async () => {
    expect(await fetchImageSafely(`${storageBaseUrl}/page.html`, storageBaseUrl, LIMITS)).toEqual({ kind: 'error', reason: 'not-image' });
    expect(await fetchImageSafely(`${storageBaseUrl}/logo.svg`, storageBaseUrl, LIMITS)).toEqual({ kind: 'error', reason: 'not-image' });
    expect(await fetchImageSafely(`${storageBaseUrl}/huge.jpg`, storageBaseUrl, LIMITS)).toEqual({ kind: 'error', reason: 'too-large' });
    expect(await fetchImageSafely(`${storageBaseUrl}/missing.jpg`, storageBaseUrl, LIMITS)).toEqual({ kind: 'error', reason: 'failed' });
  });
});
