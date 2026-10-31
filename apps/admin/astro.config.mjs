// @ts-check
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  security: { checkOrigin: true },
  env: {
    schema: {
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
