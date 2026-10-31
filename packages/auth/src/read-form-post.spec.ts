import { describe, expect, it } from 'vitest';
import { readFormPost } from './read-form-post';

const URL_ON_APP = 'http://localhost/login';

describe('readFormPost', () => {
  it('reads an urlencoded form post', async () => {
    const request = new Request(URL_ON_APP, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'email=ana%40restaurante.test&next=%2Fmenu',
    });

    const formData = await readFormPost(request);

    expect(formData?.get('email')).toBe('ana@restaurante.test');
    expect(formData?.get('next')).toBe('/menu');
  });

  it('reads a multipart form post and leaves the request body readable', async () => {
    const form = new FormData();
    form.append('email', 'ana@restaurante.test');
    const request = new Request(URL_ON_APP, { method: 'POST', body: form });

    expect((await readFormPost(request))?.get('email')).toBe('ana@restaurante.test');
    expect(request.bodyUsed).toBe(false);
  });

  it('returns null, never throws, for a malformed multipart body (I3 regression)', async () => {
    const request = new Request(URL_ON_APP, {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
      body: 'garbage',
    });

    expect(await readFormPost(request)).toBeNull();
  });

  it('returns undefined for anything that is not a form post', async () => {
    const get = new Request(URL_ON_APP);
    const json = new Request(URL_ON_APP, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });

    expect(await readFormPost(get)).toBeUndefined();
    expect(await readFormPost(json)).toBeUndefined();
  });
});
