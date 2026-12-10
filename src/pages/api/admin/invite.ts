import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { handleInvite } from '../../../server/admin.ts';
import { adminDepsFromEnv } from '../../../server/supabase-admin.ts';

export const prerender = false;

export const POST: APIRoute = ({ request }) =>
  handleInvite(request, adminDepsFromEnv(env, import.meta.env.SITE));
