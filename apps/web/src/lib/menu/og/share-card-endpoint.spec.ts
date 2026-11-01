import sharp from 'sharp';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ImageFetchResult } from '../images/image-fetch';
import type { PublicMenuResult } from '../load-public-menu';
import { buildDish, buildMenu, buildSection } from '../test-data/public-menu';
import { createShareCardResponder, type ShareCardDependencies } from './share-card-endpoint';
import { getShareCardFonts } from './share-card-fonts';
import { prepareCardPhoto } from './share-card-photos';
import { renderShareCard, renderSolidCard } from './share-card-render';

// The og:image endpoints end to end, minus the network: the real layout, fonts, rasterizer and encoder, with the
// photos served from memory

const PHOTO_URL = 'https://cdn.example.com/photo.jpg';
const BROKEN_URL = 'https://cdn.example.com/broken.jpg';
const NOT_AN_IMAGE_URL = 'https://cdn.example.com/page.html';
// WhatsApp drops larger preview images
const MAX_CARD_BYTES = 300 * 1024;
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
// JPEG rounding on a flat color
const SOLID_CARD_TOLERANCE = 2;

let photoBytes: Buffer;

// A busy 12 MP photo: grain over a gradient compresses about as badly as a real one
const buildBusyPhoto = async (): Promise<Buffer> => {
  const width = 4000;
  const height = 3000;
  const noise = Buffer.alloc(width * height * 3);
  for (let index = 0; index < noise.length; index++) noise[index] = (index * 7919 + (index >> 5) * 104729) % 256;
  return sharp(noise, { raw: { width, height, channels: 3 } }).jpeg({ quality: 90 }).toBuffer();
};

const fetchFromMemory = async (src: string): Promise<ImageFetchResult> => {
  if (src === PHOTO_URL) return { kind: 'image', bytes: photoBytes };
  if (src === NOT_AN_IMAGE_URL) return { kind: 'image', bytes: Buffer.from('<html>not an image</html>') };
  return { kind: 'error', reason: 'failed' };
};

const MENU = buildMenu({
  coverImageUrl: PHOTO_URL,
  logoUrl: PHOTO_URL,
  categories: [
    buildSection({
      dishes: [
        buildDish({ name: 'Churrasco con chimichurri', slug: 'churrasco', imageUrl: PHOTO_URL, modelGlbUrl: 'https://cdn.example.com/c.glb' }),
        buildDish({ name: 'Quesillo', slug: 'quesillo', imageUrl: BROKEN_URL }),
      ],
    }),
  ],
});

const buildDependencies = (overrides: Partial<ShareCardDependencies> = {}): ShareCardDependencies => ({
  loadMenu: async (): Promise<PublicMenuResult> => ({ kind: 'menu', menu: MENU }),
  preparePhoto: (src, size, format) => prepareCardPhoto(src, size, format, fetchFromMemory),
  getFonts: getShareCardFonts,
  render: renderShareCard,
  renderSolid: renderSolidCard,
  ...overrides,
});

const request = (dishSlug: string | null = null, menuSlug = 'la-casona') => ({ menuSlug, dishSlug, readClientAddress: () => '203.0.113.7' });

const readCard = async (response: Response) => {
  const bytes = Buffer.from(await response.arrayBuffer());
  return { bytes, metadata: await sharp(bytes).metadata() };
};

const expectShareableJpeg = async (response: Response): Promise<void> => {
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('image/jpeg');
  const { bytes, metadata } = await readCard(response);
  expect([...bytes.subarray(0, 3)]).toEqual(JPEG_MAGIC);
  expect(metadata).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
  expect(bytes.length).toBeLessThan(MAX_CARD_BYTES);
  expect(response.headers.get('content-length')).toBe(String(bytes.length));
};

beforeAll(async () => {
  photoBytes = await buildBusyPhoto();
});

describe('share card endpoint', () => {
  it('draws the menu card over its cover: a 1200×630 JPEG under 300 KB, cacheable for a day', async () => {
    const response = await createShareCardResponder(buildDependencies())(request());

    await expectShareableJpeg(response);
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=86400, stale-while-revalidate=604800');
  });

  it('draws the dish card for a dish of the menu', async () => {
    const render = vi.fn(renderShareCard);
    const response = await createShareCardResponder(buildDependencies({ render }))(request('churrasco'));

    await expectShareableJpeg(response);
    expect(render.mock.calls[0]?.[0]).toMatchObject({ kind: 'dish', dishName: 'Churrasco con chimichurri', price: 'C$ 480', hasModel: true });
  });

  it('falls back to the brand color when a photo cannot be downloaded or is not an image', async () => {
    const render = vi.fn(renderShareCard);
    const menu = buildMenu({ coverImageUrl: NOT_AN_IMAGE_URL, logoUrl: BROKEN_URL });
    const respond = createShareCardResponder(buildDependencies({ render, loadMenu: async () => ({ kind: 'menu', menu }) }));

    await expectShareableJpeg(await respond(request()));
    expect(render.mock.calls[0]?.[0]).toMatchObject({ kind: 'menu', coverDataUrl: null, logoDataUrl: null });

    await expectShareableJpeg(await createShareCardResponder(buildDependencies({ render }))(request('quesillo')));
    expect(render.mock.calls[1]?.[0]).toMatchObject({ kind: 'dish', photoDataUrl: null });
  });

  it('serves a solid brand card when drawing fails, never a 500', async () => {
    const render = vi.fn(async () => {
      throw new Error('satori exploded');
    });
    const response = await createShareCardResponder(buildDependencies({ render }))(request());

    const { bytes, metadata } = await readCard(response.clone());
    await expectShareableJpeg(response);
    // The solid card: one color, no text, in a baseline JPEG every preview client decodes
    expect(metadata.isProgressive).toBe(false);
    const { channels } = await sharp(bytes).stats();
    expect(channels.every((channel) => channel.max - channel.min <= SOLID_CARD_TOLERANCE)).toBe(true);
  });

  it('serves a short-lived default card when the API is down, and a 404 for an unknown menu', async () => {
    const down = await createShareCardResponder(buildDependencies({ loadMenu: async () => ({ kind: 'error' }) }))(request());
    await expectShareableJpeg(down);
    expect(down.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=60');

    const unknown = await createShareCardResponder(buildDependencies({ loadMenu: async () => ({ kind: 'notFound' }) }))(request());
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get('cache-control')).toBe('no-store');
  });

  it('answers even when loading the menu throws', async () => {
    const respond = createShareCardResponder(
      buildDependencies({
        loadMenu: async () => {
          throw new Error('unexpected');
        },
      }),
    );

    await expectShareableJpeg(await respond(request()));
  });

  it('draws a card once per menu version and serves the next requests from memory', async () => {
    const render = vi.fn(renderShareCard);
    const respond = createShareCardResponder(buildDependencies({ render }));

    await Promise.all([respond(request()), respond(request())]);
    await respond(request());
    expect(render).toHaveBeenCalledTimes(1);

    await respond(request('churrasco'));
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('falls back to the menu card for a dish that is no longer on the menu', async () => {
    const render = vi.fn(renderShareCard);
    await createShareCardResponder(buildDependencies({ render }))(request('ya-no-existe'));

    expect(render.mock.calls[0]?.[0]).toMatchObject({ kind: 'menu' });
  });
});
