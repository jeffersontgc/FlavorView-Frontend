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
      // Base URL of the public web app that serves the menus (the console only builds links to it)
      FLAVORVIEW_WEB_URL: envField.string({
        context: 'server',
        access: 'secret',
        url: true,
        default: 'http://localhost:4321',
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
