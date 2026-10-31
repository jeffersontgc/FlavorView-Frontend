import type { APIRoute, AstroRuntimeLogger } from 'astro';
import { isLocalService } from 'astro/assets';
import { getConfiguredImageService, imageConfig } from 'astro:assets';
import {
  IMAGE_FALLBACK_CACHE_CONTROL,
  MAX_CONCURRENT_IMAGE_TRANSFORMS,
  MAX_SOURCE_IMAGE_BYTES,
  MAX_SOURCE_IMAGE_REDIRECTS,
  RESIZED_IMAGE_CACHE_BYTES,
  RESIZED_IMAGE_CACHE_CONTROL,
  RESIZED_IMAGE_CACHE_TTL_MS,
  SOURCE_IMAGE_CACHE_BYTES,
  SOURCE_IMAGE_CACHE_TTL_MS,
  SOURCE_IMAGE_TIMEOUT_MS,
} from '../constants';
import { createByteCache } from './image-cache';
import { getImageSigningKey, getStorageBaseUrl } from './image-env';
import { fetchImageSafely, type ImageFetchResult } from './image-fetch';
import { isSignedImageQuery } from './image-signature';
import { classifyImageSource } from './image-source-policy';
import { createTaskLimiter } from './task-limiter';

// The image endpoint (`/_image`, set as image.endpoint in astro.config): Astro's own one plus what owner-provided URLs
// need. It only serves URLs a menu page signed, downloads them through the SSRF-safe fetch, resizes them with the
// configured service (sharp), and keeps the results in memory. When an image cannot be downloaded or processed, it
// redirects to the original URL, so the diner still sees the photo the owner gave.

type ResizedImage = { kind: 'image'; data: Uint8Array; contentType: string } | { kind: 'fallback'; reason: string };

const FORBIDDEN_STATUS = 403;
const BAD_REQUEST_STATUS = 400;
const FALLBACK_REDIRECT_STATUS = 302;
// sharp reports `jpg`, the media type is image/jpeg
const MEDIA_TYPE_BY_FORMAT: Record<string, string> = { jpg: 'image/jpeg', svg: 'image/svg+xml' };

const FETCH_LIMITS = {
  maxBytes: MAX_SOURCE_IMAGE_BYTES,
  timeoutMs: SOURCE_IMAGE_TIMEOUT_MS,
  maxRedirects: MAX_SOURCE_IMAGE_REDIRECTS,
};

// One download per original, whatever the number of widths and formats asked for it
const sourceImages = createByteCache<ImageFetchResult>({
  maxBytes: SOURCE_IMAGE_CACHE_BYTES,
  ttlMs: SOURCE_IMAGE_CACHE_TTL_MS,
  sizeOf: (result) => (result.kind === 'image' ? result.bytes.length : 0),
  shouldKeep: (result) => result.kind === 'image',
});

const resizedImages = createByteCache<ResizedImage>({
  maxBytes: RESIZED_IMAGE_CACHE_BYTES,
  ttlMs: RESIZED_IMAGE_CACHE_TTL_MS,
  sizeOf: (result) => (result.kind === 'image' ? result.data.length : 0),
  shouldKeep: (result) => result.kind === 'image',
});

// The image settings as the runtime service sees them (a build/runtime pair is reduced to its runtime half)
const transformConfig = {
  ...imageConfig,
  service: 'runtime' in imageConfig.service ? imageConfig.service.runtime : imageConfig.service,
};

// sharp shares the libuv thread pool with the static files: a burst of resizes must leave room for them
const limitTransforms = createTaskLimiter(MAX_CONCURRENT_IMAGE_TRANSFORMS);

const toMediaType = (format: string): string => MEDIA_TYPE_BY_FORMAT[format] ?? `image/${format}`;

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const redirectToOriginal = (src: string): Response =>
  new Response(null, {
    status: FALLBACK_REDIRECT_STATUS,
    headers: { Location: src, 'Cache-Control': IMAGE_FALLBACK_CACHE_CONTROL },
  });

const resizeImage = async (url: URL, src: string, logger: AstroRuntimeLogger): Promise<ResizedImage> => {
  const service = await getConfiguredImageService();
  if (!isLocalService(service)) return { kind: 'fallback', reason: 'no local image service' };
  const transform = await service.parseURL(url, transformConfig, logger);
  if (!transform) return { kind: 'fallback', reason: 'unreadable transform' };

  const source = await sourceImages.getOrCreate(src, () => fetchImageSafely(src, getStorageBaseUrl(), FETCH_LIMITS));
  if (source.kind === 'error') return { kind: 'fallback', reason: `download ${source.reason}` };
  try {
    const { data, format } = await limitTransforms(() =>
      service.transform(new Uint8Array(source.bytes), transform, transformConfig, logger),
    );
    return { kind: 'image', data, contentType: toMediaType(format) };
  } catch (error) {
    return { kind: 'fallback', reason: `processing failed: ${describeError(error)}` };
  }
};

export const prerender = false;

export const GET: APIRoute = async ({ request, logger }) => {
  const url = new URL(request.url);
  if (!isSignedImageQuery(url.search, getImageSigningKey())) return new Response(null, { status: FORBIDDEN_STATUS });
  const src = url.searchParams.get('href');
  if (!src) return new Response(null, { status: BAD_REQUEST_STATUS });
  // Signed URLs only name allowed sources; checked again in case the storage setting changed since the render
  if (!classifyImageSource(src, getStorageBaseUrl())) return redirectToOriginal(src);

  try {
    const resized = await resizedImages.getOrCreate(url.search, () => resizeImage(url, src, logger));
    if (resized.kind === 'fallback') {
      logger.warn(`Menu image served as the original (${resized.reason}): ${src}`);
      return redirectToOriginal(src);
    }
    return new Response(Buffer.from(resized.data), {
      headers: { 'Content-Type': resized.contentType, 'Cache-Control': RESIZED_IMAGE_CACHE_CONTROL },
    });
  } catch (error) {
    logger.error(`Menu image request failed, served as the original: ${describeError(error)}`);
    return redirectToOriginal(src);
  }
};
