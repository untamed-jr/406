import type { APIRoute } from 'astro';

export const prerender = false;

/** Liveness check for uptime monitoring. Reveals nothing about configuration. */
export const GET: APIRoute = () =>
  new Response(JSON.stringify({ status: 'ok' }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
