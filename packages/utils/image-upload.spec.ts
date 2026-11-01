import { describe, expect, it, vi } from 'vitest';
import { applyPostedImageFiles, ImageUploadError, type UploadedImage } from './image-upload';

const EMPTY_FILE = new File([], '', { type: 'application/octet-stream' });
const photo = (name: string) => new File([new Uint8Array(16)], name, { type: 'image/jpeg' });
const uploaded = (url: string): UploadedImage => ({ url, width: 1600, height: 1200, kind: 'dish' });

describe('applyPostedImageFiles (no-JS path)', () => {
  it('uploads each posted file and puts its URL in the same slot', async () => {
    const formData = new FormData();
    ['https://a.example/1.jpg', '', ''].forEach((url) => formData.append('photoUrls', url));
    [EMPTY_FILE, photo('2.jpg'), EMPTY_FILE].forEach((file) => formData.append('photoUrlsFile', file));
    const upload = vi.fn(async (file: File) => uploaded(`https://files.example/${file.name}.webp`));

    const failure = await applyPostedImageFiles(formData, [{ urlFieldName: 'photoUrls', kind: 'dish' }], upload);

    expect(failure).toBeUndefined();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(formData.getAll('photoUrls')).toEqual(['https://a.example/1.jpg', 'https://files.example/2.jpg.webp', '']);
  });

  it('leaves the URL alone when no file was chosen', async () => {
    const formData = new FormData();
    formData.append('logoUrl', 'https://a.example/logo.png');
    formData.append('logoUrlFile', EMPTY_FILE);
    const upload = vi.fn();

    await applyPostedImageFiles(formData, [{ urlFieldName: 'logoUrl', kind: 'logo' }], upload);

    expect(upload).not.toHaveBeenCalled();
    expect(formData.get('logoUrl')).toBe('https://a.example/logo.png');
  });

  it('reports the failing field and position', async () => {
    const formData = new FormData();
    formData.append('coverImageUrl', '');
    formData.append('coverImageUrlFile', photo('cover.jpg'));

    const failure = await applyPostedImageFiles(formData, [{ urlFieldName: 'coverImageUrl', kind: 'cover' }], async () => {
      throw new ImageUploadError(415);
    });

    expect(failure).toEqual({ urlFieldName: 'coverImageUrl', index: 0, status: 415 });
  });
});
