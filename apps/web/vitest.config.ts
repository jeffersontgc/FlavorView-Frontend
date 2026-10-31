/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Astro's Vite config resolves the `astro:*` virtual modules the server code imports
export default getViteConfig({ test: { include: ['src/**/*.spec.ts'] } });
