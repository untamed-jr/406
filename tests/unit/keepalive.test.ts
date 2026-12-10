import { describe, expect, it, vi } from 'vitest';
import { pingSupabase } from '../../src/server/keepalive.ts';

const env = {
  PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
};

describe('pingSupabase', () => {
  it('calls the keepalive function with the publishable key', async () => {
    const fetchImpl = vi.fn(async () => new Response('true', { status: 200 }));
    await expect(pingSupabase(env, fetchImpl)).resolves.toBe('ok');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe('https://abc.supabase.co/rest/v1/rpc/keepalive');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ apikey: 'sb_publishable_test' });
  });

  it('skips quietly when Supabase is not configured', async () => {
    const fetchImpl = vi.fn();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(pingSupabase({}, fetchImpl)).resolves.toBe('skipped');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('fails loudly when Supabase answers with an error', async () => {
    const fetchImpl = vi.fn(
      async () => new Response('', { status: 503, statusText: 'Unavailable' }),
    );
    await expect(pingSupabase(env, fetchImpl)).rejects.toThrow('503 Unavailable');
  });
});
