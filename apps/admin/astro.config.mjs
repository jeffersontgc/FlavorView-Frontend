// @ts-check
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';

// Read at build time: allowedDomains is baked into the server build. Set PUBLIC_ORIGIN when building for production
const { PUBLIC_ORIGIN } = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

// Behind a TLS-terminating proxy Astro must trust its X-Forwarded-Host/Proto for the public origin only,
// so the request URL (and checkOrigin) see https://admin… instead of the internal http://host:port
/** @param {string | undefined} publicOrigin */
const buildAllowedDomains = (publicOrigin) => {
  if (!publicOrigin) return [];
  const { protocol, hostname, port } = new URL(publicOrigin);
  return [{ protocol: protocol.replace(':', ''), hostname, ...(port ? { port } : {}) }];
};

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  security: { checkOrigin: true, allowedDomains: buildAllowedDomains(PUBLIC_ORIGIN) },
  env: {
    schema: {
      // Public origin of this app (https://admin.example.com) when it runs behind a proxy; unset in development
      PUBLIC_ORIGIN: envField.string({ context: 'server', access: 'secret', url: true, optional: true }),
      // Shared with the API (web-be FLAVORVIEW_INTERNAL_SECRET): lets the API trust the end user IP this server forwards
      FLAVORVIEW_INTERNAL_SECRET: envField.string({ context: 'server', access: 'secret', min: 32, optional: true }),
      // `secret` so the value is read at runtime instead of being inlined at build time
      FLAVORVIEW_API_URL: envField.string({
        context: 'server',
        access: 'secret',
        url: true,
        default: 'http://localhost:3000/graphql',
      }),
      // Base URL of the public web app that serves the menus (the QR encodes {base}/menu/{slug})
      FLAVORVIEW_WEB_URL: envField.string({
        context: 'server',
        access: 'secret',
        url: true,
        default: 'http://localhost:4321',
      }),
      // Public base of the API's file storage (scan models): the dish form accepts model URLs under it even
      // when they are not https (localhost in development). In production, the R2 public domain
      FLAVORVIEW_FILES_URL: envField.string({
        context: 'server',
        access: 'secret',
        url: true,
        default: 'http://localhost:3000/files',
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
