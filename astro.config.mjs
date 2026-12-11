// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// An unset GitHub variable arrives as an empty string, so use || rather than ??.
const site = process.env.SITE_URL || 'https://burbankmasons.org';

export default defineConfig({
  site,
  output: 'static',
  // Build-time image processing keeps hosting at $0 (no Cloudflare Images binding).
  adapter: cloudflare({ imageService: 'compile' }),
  // No Astro sessions: auth lives in Supabase, so no KV namespace gets provisioned.
  session: false,
  integrations: [
    react(),
    // The dashboard and its API stay out of search results.
    sitemap({
      filter: (page) => !/\/(admin|api)\//.test(new URL(page).pathname),
      // Pages rendered on request are not found by the sitemap on its own.
      customPages: [new URL('/calendar/', site).href],
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // The 3D tour's chunk (three.js, about 130 KB gzipped) is over Vite's
    // 500 KB warning on purpose. It loads only when a visitor asks for it.
    build: { chunkSizeWarningLimit: 600 },
  },
});
