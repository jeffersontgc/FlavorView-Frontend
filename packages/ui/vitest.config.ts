/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Astro's Vite config compiles the `.astro` components the tests render
export default getViteConfig({ test: { include: ['src/**/*.spec.ts'] } });
