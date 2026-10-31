import { describe, expect, it } from 'vitest';
import { isSignedImageQuery, signImageUrl } from './image-signature';

const KEY = Buffer.from('a test key that is long enough..');
const OTHER_KEY = Buffer.from('another key, from another server');
const IMAGE_URL = '/_image?href=https%3A%2F%2Fimages.example.com%2Fa.jpg&w=96&h=96&f=webp&fit=cover';

const toSearch = (url: string): string => url.slice(url.indexOf('?'));

describe('image URL signature', () => {
  it('accepts the URLs it signed', () => {
    const signed = signImageUrl(IMAGE_URL, KEY);
    expect(signed.startsWith(`${IMAGE_URL}&s=`)).toBe(true);
    expect(isSignedImageQuery(toSearch(signed), KEY)).toBe(true);
  });

  it('refuses unsigned, tampered or foreign URLs', () => {
    const signed = signImageUrl(IMAGE_URL, KEY);
    expect(isSignedImageQuery(toSearch(IMAGE_URL), KEY)).toBe(false);
    expect(isSignedImageQuery(toSearch(signed.replace('w=96', 'w=4000')), KEY)).toBe(false);
    expect(isSignedImageQuery(toSearch(signed.replace('images.example.com', 'evil.example.com')), KEY)).toBe(false);
    expect(isSignedImageQuery(toSearch(signed), OTHER_KEY)).toBe(false);
    expect(isSignedImageQuery(`${toSearch(IMAGE_URL)}&s=short`, KEY)).toBe(false);
  });
});
