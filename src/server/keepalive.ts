export type KeepaliveEnv = {
  PUBLIC_SUPABASE_URL?: string;
  PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
};

/**
 * Touches the database once a day so the free Supabase project never pauses
 * for inactivity. Throws on failure so it shows up in the Worker's logs.
 */
export async function pingSupabase(
  env: KeepaliveEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<'ok' | 'skipped'> {
  const url = env.PUBLIC_SUPABASE_URL;
  const key = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.warn('keepalive: Supabase is not configured; skipping.');
    return 'skipped';
  }
  const response = await fetchImpl(new URL('/rest/v1/rpc/keepalive', url), {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: '{}',
  });
  if (!response.ok) {
    throw new Error(`keepalive: Supabase answered ${response.status} ${response.statusText}`);
  }
  return 'ok';
}
