// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // An unset GitHub variable arrives as an empty string, so use || rather than ??.
  site: process.env.SITE_URL || 'https://burbankmasons.org',
  output: 'static',
  // Build-time image processing keeps hosting at $0 (no Cloudflare Images binding).
  adapter: cloudflare({ imageService: 'compile' }),
  // No Astro sessions: auth lives in Supabase, so no KV namespace gets provisioned.
  session: false,
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
