import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { handleRemove } from '../../../../server/admin.ts';
import { adminDepsFromEnv } from '../../../../server/supabase-admin.ts';

export const prerender = false;

export const DELETE: APIRoute = ({ request, params }) =>
  handleRemove(request, params.id, adminDepsFromEnv(env, import.meta.env.SITE));
