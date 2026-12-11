/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Astro's Vite setup lets tests render .astro components with the container API.
// The project's config is left out: its Cloudflare adapter only works in a Worker.
export default getViteConfig(
  {
    test: {
      include: ['tests/**/*.test.{ts,tsx}'],
      environment: 'node',
    },
  },
  { configFile: false },
);
