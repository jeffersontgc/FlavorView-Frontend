import { JPEG_MIME_TYPE, MAX_PHOTO_BYTES } from '../capture/capture-constants';
import { analyzeFrame, getAnalysisSize, type FrameMetrics } from '../capture/quality-check';

// Video frame → photo for KIRI, and the small frames for the live quality checks. Browser only

// Long side of a stored photo: enough detail for the reconstruction, small enough to upload on mobile data
export const PHOTO_MAX_LONG_SIDE_PX = 2048;
export const PHOTO_JPEG_QUALITY = 0.88;
// Tried in order only when a photo comes out over MAX_PHOTO_BYTES (a very detailed scene)
const FALLBACK_JPEG_QUALITIES: readonly number[] = [0.8, 0.7, 0.6];
// Analysis frames are tiny, so roughly ten per second cost about a millisecond each
export const FRAME_ANALYSIS_INTERVAL_MS = 100;
const CANVAS_2D = '2d';

export type GrabbedPhoto = { blob: Blob; metrics: FrameMetrics };

type Size = { width: number; height: number };

export const getPhotoSize = (sourceWidth: number, sourceHeight: number): Size => {
  const scale = Math.min(1, PHOTO_MAX_LONG_SIDE_PX / Math.max(sourceWidth, sourceHeight));
  return { width: Math.round(sourceWidth * scale), height: Math.round(sourceHeight * scale) };
};

const createContext = (size: Size, willReadFrequently = false): CanvasRenderingContext2D => {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext(CANVAS_2D, { willReadFrequently });
  if (!context) throw new Error('Canvas 2D is not available');
  return context;
};

// iOS Safari counts every canvas backing store against a fixed budget and frees them late: a canvas is
// reused for the whole session (resized only when the size changes) and shrunk to 0x0 when released
const resizeOrCreate = (
  context: CanvasRenderingContext2D | null,
  size: Size,
  willReadFrequently = false,
): CanvasRenderingContext2D => {
  if (!context) return createContext(size, willReadFrequently);
  if (context.canvas.width !== size.width || context.canvas.height !== size.height) {
    context.canvas.width = size.width;
    context.canvas.height = size.height;
  }
  return context;
};

const releaseCanvas = (context: CanvasRenderingContext2D | null): void => {
  if (!context) return;
  context.canvas.width = 0;
  context.canvas.height = 0;
};

const readMetrics = (source: CanvasImageSource, context: CanvasRenderingContext2D): FrameMetrics => {
  const { width, height } = context.canvas;
  context.drawImage(source, 0, 0, width, height);
  return analyzeFrame(context.getImageData(0, 0, width, height));
};

const encodeJpeg = (canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, JPEG_MIME_TYPE, quality));

const encodeWithinLimit = async (canvas: HTMLCanvasElement): Promise<Blob> => {
  let blob = await encodeJpeg(canvas, PHOTO_JPEG_QUALITY);
  for (const quality of FALLBACK_JPEG_QUALITIES) {
    if (blob && blob.size <= MAX_PHOTO_BYTES) break;
    blob = await encodeJpeg(canvas, quality);
  }
  if (!blob || blob.size > MAX_PHOTO_BYTES) throw new Error('The photo could not be encoded under the size limit');
  return blob;
};

export type PhotoGrabber = {
  // The exact pixels stored are also checked: a shot taken mid-movement is caught here even when the
  // preview frame before it was sharp
  grab: (video: HTMLVideoElement) => Promise<GrabbedPhoto>;
  // Shrinks both canvases to 0x0 and drops them; the next grab creates them again
  release: () => void;
};

// One photo canvas and one analysis canvas for the whole capture session
export const createPhotoGrabber = (): PhotoGrabber => {
  let photoContext: CanvasRenderingContext2D | null = null;
  let analysisContext: CanvasRenderingContext2D | null = null;

  return {
    grab: async (video) => {
      photoContext = resizeOrCreate(photoContext, getPhotoSize(video.videoWidth, video.videoHeight));
      const { canvas } = photoContext;
      photoContext.drawImage(video, 0, 0, canvas.width, canvas.height);
      analysisContext = resizeOrCreate(analysisContext, getAnalysisSize(canvas.width, canvas.height), true);
      const metrics = readMetrics(canvas, analysisContext);
      return { blob: await encodeWithinLimit(canvas), metrics };
    },
    release: () => {
      releaseCanvas(photoContext);
      releaseCanvas(analysisContext);
      photoContext = null;
      analysisContext = null;
    },
  };
};

const HAVE_CURRENT_DATA = 2;

// Calls back with the quality metrics of the live video about ten times per second, while the tab is visible
export const startFrameSampler = (video: HTMLVideoElement, onMetrics: (metrics: FrameMetrics, nowMs: number) => void): (() => void) => {
  let context: CanvasRenderingContext2D | null = null;
  let frameId = 0;
  let lastSampleAt = 0;
  let isRunning = true;

  const getContext = (): CanvasRenderingContext2D => {
    const size = getAnalysisSize(video.videoWidth, video.videoHeight);
    context = resizeOrCreate(context, size, true);
    return context;
  };

  const sample = (timestamp: number) => {
    if (!isRunning) return;
    frameId = requestAnimationFrame(sample);
    if (timestamp - lastSampleAt < FRAME_ANALYSIS_INTERVAL_MS || video.readyState < HAVE_CURRENT_DATA || !video.videoWidth) return;
    lastSampleAt = timestamp;
    onMetrics(readMetrics(video, getContext()), Date.now());
  };

  frameId = requestAnimationFrame(sample);
  return () => {
    isRunning = false;
    cancelAnimationFrame(frameId);
    releaseCanvas(context);
    context = null;
  };
};
