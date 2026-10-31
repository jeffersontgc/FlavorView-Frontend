import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPhotoGrabber, startFrameSampler } from './photo-capture';

// A capture session of ~70 shots must not allocate a canvas per shot: iOS Safari has a fixed canvas-memory budget

const FULL_CAPTURE_SHOTS = 70;
const HAVE_ENOUGH_DATA = 4;

type FakeCanvas = { width: number; height: number; getContext: () => unknown; toBlob: (callback: BlobCallback) => void };

const createFakeCanvas = (): FakeCanvas => {
  const canvas: FakeCanvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob: (callback) => callback(new Blob([new Uint8Array(1024)], { type: 'image/jpeg' })),
  };
  const context = {
    canvas,
    drawImage: vi.fn(),
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4),
      width,
      height,
    }),
  };
  return canvas;
};

const buildVideo = (videoWidth = 4000, videoHeight = 3000) =>
  ({ videoWidth, videoHeight, readyState: HAVE_ENOUGH_DATA }) as HTMLVideoElement;

describe('photo capture canvases', () => {
  let created: FakeCanvas[];

  beforeEach(() => {
    created = [];
    vi.stubGlobal('document', {
      createElement: vi.fn(() => {
        const canvas = createFakeCanvas();
        created.push(canvas);
        return canvas;
      }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it(`reuses one photo canvas and one analysis canvas across ${FULL_CAPTURE_SHOTS} shots`, async () => {
    const grabber = createPhotoGrabber();

    for (let shot = 0; shot < FULL_CAPTURE_SHOTS; shot++) {
      const { blob } = await grabber.grab(buildVideo());
      expect(blob.size).toBeGreaterThan(0);
    }

    expect(created).toHaveLength(2);
    expect(created[0]).toMatchObject({ width: 2048, height: 1536 });
  });

  it('resizes the same canvas when the camera resolution changes', async () => {
    const grabber = createPhotoGrabber();

    await grabber.grab(buildVideo(4000, 3000));
    await grabber.grab(buildVideo(1920, 1440));

    expect(created).toHaveLength(2);
    expect(created[0]).toMatchObject({ width: 1920, height: 1440 });
  });

  it('shrinks both canvases to 0x0 on release, and creates them again for the next shot', async () => {
    const grabber = createPhotoGrabber();
    await grabber.grab(buildVideo());

    grabber.release();

    expect(created.map(({ width, height }) => [width, height])).toEqual([
      [0, 0],
      [0, 0],
    ]);
    await grabber.grab(buildVideo());
    expect(created).toHaveLength(4);
  });

  it('the frame sampler reuses its canvas and releases it when stopped', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const onMetrics = vi.fn();
    const stop = startFrameSampler(buildVideo(), onMetrics);

    for (let frame = 1; frame <= 20; frame++) frames.at(-1)?.(frame * 1000);
    stop();

    expect(onMetrics).toHaveBeenCalledTimes(20);
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ width: 0, height: 0 });
  });
});
