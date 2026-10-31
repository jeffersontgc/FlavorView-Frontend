import { describe, expect, it } from 'vitest';
import { classifyImageSource, isInternalHostname, isPublicIpAddress } from './image-source-policy';

const STORAGE_BASE_URL = 'http://localhost:3000/files';

describe('image source policy (SSRF guard)', () => {
  it('accepts any public https image', () => {
    expect(classifyImageSource('https://images.example.com/dishes/churrasco.jpg', null)).toBe('remote');
    expect(classifyImageSource('https://8.8.8.8/photo.jpg', null)).toBe('remote');
  });

  it('trusts our own storage as configured, http included, but only under its base path', () => {
    expect(classifyImageSource('http://localhost:3000/files/menu/cover.jpg', STORAGE_BASE_URL)).toBe('storage');
    expect(classifyImageSource('http://localhost:3000/graphql', STORAGE_BASE_URL)).toBeNull();
    expect(classifyImageSource('http://localhost:3000/files-other/x.jpg', STORAGE_BASE_URL)).toBeNull();
    expect(classifyImageSource('http://localhost:3000/files/../graphql', STORAGE_BASE_URL)).toBeNull();
    expect(classifyImageSource('http://localhost:3000/files/menu/cover.jpg', null)).toBeNull();
  });

  it('refuses http, other schemes and URLs with credentials', () => {
    expect(classifyImageSource('http://images.example.com/a.jpg', STORAGE_BASE_URL)).toBeNull();
    expect(classifyImageSource('file:///etc/passwd', STORAGE_BASE_URL)).toBeNull();
    expect(classifyImageSource('data:image/png;base64,AAAA', STORAGE_BASE_URL)).toBeNull();
    expect(classifyImageSource('https://user:secret@images.example.com/a.jpg', null)).toBeNull();
    expect(classifyImageSource('not a url', null)).toBeNull();
  });

  it('refuses loopback, private, link-local and metadata hosts, in every spelling', () => {
    const internalUrls = [
      'https://localhost/a.jpg',
      'https://api.localhost/a.jpg',
      'https://127.0.0.1/a.jpg',
      'https://2130706433/a.jpg',
      'https://0x7f.1/a.jpg',
      'https://10.1.2.3/a.jpg',
      'https://172.20.0.5/a.jpg',
      'https://192.168.1.10/a.jpg',
      'https://169.254.169.254/latest/meta-data/',
      'https://100.100.100.200/a.jpg',
      'https://metadata.google.internal/a.jpg',
      'https://router.local/a.jpg',
      'https://0.0.0.0/a.jpg',
      'https://[::1]/a.jpg',
      'https://[::ffff:127.0.0.1]/a.jpg',
      'https://[fd00:ec2::254]/a.jpg',
      'https://[fe80::1]/a.jpg',
    ];
    internalUrls.forEach((url) => expect(classifyImageSource(url, STORAGE_BASE_URL), url).toBeNull());
  });

  it('tells public addresses from internal ones', () => {
    expect(isPublicIpAddress('93.184.216.34')).toBe(true);
    expect(isPublicIpAddress('2606:4700::6810:84e5')).toBe(true);
    expect(isPublicIpAddress('127.0.0.1')).toBe(false);
    expect(isPublicIpAddress('::ffff:10.0.0.1')).toBe(false);
    expect(isPublicIpAddress('64:ff9b::a00:1')).toBe(false);
    expect(isPublicIpAddress('not-an-ip')).toBe(false);
    expect(isInternalHostname('images.example.com')).toBe(false);
    expect(isInternalHostname('localhost.')).toBe(true);
  });
});
