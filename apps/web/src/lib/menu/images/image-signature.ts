import { createHmac, timingSafeEqual } from 'node:crypto';

// Image URLs are signed by the page that renders them, so the image endpoint only resizes what a menu asked for:
// nobody can use it as an open proxy (or an open redirect, for its fallback) with an URL of their own.
// The signature covers the whole query before it, and is always its last parameter.

const SIGNATURE_PARAM = 's';
const SIGNATURE_SEPARATOR = `&${SIGNATURE_PARAM}=`;
// 128 bits of the HMAC-SHA256 are plenty for a URL signature, and keep the URLs short
const SIGNATURE_BYTES = 16;

const computeSignature = (query: string, key: Buffer): Buffer =>
  createHmac('sha256', key).update(query).digest().subarray(0, SIGNATURE_BYTES);

// `/_image?href=...&w=96&f=webp` → the same URL with `&s=<signature>` at the end
export const signImageUrl = (url: string, key: Buffer): string => {
  const queryStart = url.indexOf('?');
  if (queryStart === -1) return url;
  return `${url}${SIGNATURE_SEPARATOR}${computeSignature(url.slice(queryStart + 1), key).toString('base64url')}`;
};

// `search` as URL gives it (`?href=...&s=...`)
export const isSignedImageQuery = (search: string, key: Buffer): boolean => {
  const query = search.startsWith('?') ? search.slice(1) : search;
  const separatorIndex = query.lastIndexOf(SIGNATURE_SEPARATOR);
  if (separatorIndex === -1) return false;
  const given = Buffer.from(query.slice(separatorIndex + SIGNATURE_SEPARATOR.length), 'base64url');
  const expected = computeSignature(query.slice(0, separatorIndex), key);
  return given.length === expected.length && timingSafeEqual(given, expected);
};
