// @ts-check
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';

// Read at build time: allowedDomains is baked into the server build. Set PUBLIC_ORIGIN when building for production
const { PUBLIC_ORIGIN } = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

// Behind a TLS-terminating proxy Astro must trust its X-Forwarded-Host/Proto for the public origin only
/** @param {string | undefined} publicOrigin */
const buildAllowedDomains = (publicOrigin) => {
  if (!publicOrigin) return [];
  const { protocol, hostname, port } = new URL(publicOrigin);
  return [{ protocol: protocol.replace(':', ''), hostname, ...(port ? { port } : {}) }];
};

// Vercel sets VERCEL=1 in its builds: there each page and endpoint runs in a Node.js function (never Edge: the
// server code needs node:crypto and AsyncLocalStorage). Anywhere else (local production runs, the e2e harness) the
// app stays a standalone Node server (dist/server/entry.mjs). No app uses Astro.session, so neither needs a session
// driver; the region (iad1) is set in vercel.json
// sharp (the /_image endpoint) and its native binaries for the build platform are traced into the function by the
// adapter. The endpoint's in-memory image caches live per function instance: a cold instance just downloads again
const adapter = process.env.VERCEL ? vercel() : node({ mode: 'standalone' });

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter,
  // The public menu has no forms or sessions; checkOrigin stays on as the default
  security: { checkOrigin: true, allowedDomains: buildAllowedDomains(PUBLIC_ORIGIN) },
  env: {
    schema: {
      // `secret` so the values are read at runtime instead of being inlined at build time
      FLAVORVIEW_API_URL: envField.string({
        context: 'server',
        access: 'secret',
        url: true,
        default: 'http://localhost:3000/graphql',
      }),
      // Shared with the API (web-be FLAVORVIEW_INTERNAL_SECRET): lets the API rate-limit each diner by IP
      FLAVORVIEW_INTERNAL_SECRET: envField.string({ context: 'server', access: 'secret', min: 32, optional: true }),
      // Origin of the admin app (port 4324 in development): the only page allowed to frame the owner's menu preview
      FLAVORVIEW_ADMIN_URL: envField.string({
        context: 'server',
        access: 'secret',
        url: true,
        default: 'http://localhost:4324',
      }),
      // Public origin of this app (https://menu.example.com) when it runs behind a proxy; unset in development
      PUBLIC_ORIGIN: envField.string({ context: 'server', access: 'secret', url: true, optional: true }),
      // Base URL of the API's file storage (web-be STORAGE_*_PUBLIC_URL): its images are resized even over http
      FLAVORVIEW_FILES_URL: envField.string({ context: 'server', access: 'secret', url: true, optional: true }),
      // Production address of the menu site: canonical URLs, share images, sitemap. Never the request host, so a
      // preview deployment (or the e2e servers, which set it to their own address) never names itself canonical
      PUBLIC_SITE_URL: envField.string({
        context: 'server',
        access: 'secret',
        url: true,
        default: 'https://flavorview-menu.vercel.app',
      }),
      // Set by Vercel at runtime (production, preview, development); preview and development deployments are noindex
      VERCEL_ENV: envField.enum({
        context: 'server',
        access: 'secret',
        values: ['production', 'preview', 'development'],
        optional: true,
      }),
    },
  },
  // Menu photos are owner-provided URLs: resized by our own endpoint (signed URLs, SSRF-safe download, in-memory
  // cache, original as the fallback; src/lib/menu/images). Any https host is a candidate; the endpoint refuses internal
  // ones. http is only for a local storage (development, e2e), and the endpoint only accepts it from FLAVORVIEW_FILES_URL
  image: {
    endpoint: { route: '/_image', entrypoint: './src/lib/menu/images/image-endpoint.ts' },
    remotePatterns: [{ protocol: 'https' }, { protocol: 'http', hostname: 'localhost' }, { protocol: 'http', hostname: '127.0.0.1' }],
    // AVIF effort 2: about 4x faster than the default 4 for the same size (a 1280 px cover in ~0.1 s); the pixel cap
    // refuses decompression bombs (a 48 MP phone photo still fits)
    service: { entrypoint: 'astro/assets/services/sharp', config: { avif: { effort: 2 }, limitInputPixels: 60_000_000 } },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
