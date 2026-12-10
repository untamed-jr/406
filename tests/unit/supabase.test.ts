import { describe, expect, it } from 'vitest';
import { getBrowserClient, MissingConfigError, readConfig } from '../../src/lib/supabase.ts';

describe('getBrowserClient', () => {
  it('throws MissingConfigError when settings are absent', () => {
    expect(() => getBrowserClient({})).toThrow(MissingConfigError);
    expect(() => getBrowserClient({ url: 'https://x.supabase.co' })).toThrow(MissingConfigError);
  });

  it('reads only the public settings', () => {
    expect(
      readConfig({
        PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
        PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
        SUPABASE_SECRET_KEY: 'never-read',
      }),
    ).toEqual({ url: 'https://x.supabase.co', key: 'sb_publishable_x' });
  });
});
