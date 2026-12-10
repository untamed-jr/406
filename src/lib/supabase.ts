import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AccessLevel, Area, SessionUser } from './permissions.ts';

/** Thrown when the site was built without Supabase settings (e.g. before accounts exist). */
export class MissingConfigError extends Error {
  constructor() {
    super(
      'Supabase is not configured: set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
    this.name = 'MissingConfigError';
  }
}

export type SupabaseConfig = { url?: string | undefined; key?: string | undefined };

export function readConfig(
  env: Record<string, string | undefined> = import.meta.env,
): SupabaseConfig {
  return { url: env.PUBLIC_SUPABASE_URL, key: env.PUBLIC_SUPABASE_PUBLISHABLE_KEY };
}

let client: SupabaseClient | undefined;

/** The browser's Supabase client. It only ever holds the publishable key. */
export function getBrowserClient(config: SupabaseConfig = readConfig()): SupabaseClient {
  if (!config.url || !config.key) throw new MissingConfigError();
  client ??= createClient(config.url, config.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

type ProfileRow = { id: string; email: string; is_admin: boolean };
type PermissionRow = { area: Area; level: AccessLevel };

/** Loads the signed-in user with their permissions, or null when signed out. */
export async function loadSessionUser(supabase: SupabaseClient): Promise<SessionUser | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const [profile, permissions] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, is_admin')
      .eq('id', auth.user.id)
      .single<ProfileRow>(),
    supabase
      .from('area_permissions')
      .select('area, level')
      .eq('user_id', auth.user.id)
      .overrideTypes<PermissionRow[], { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (permissions.error) throw permissions.error;
  return {
    id: profile.data.id,
    email: profile.data.email,
    isAdmin: profile.data.is_admin,
    permissions: Object.fromEntries((permissions.data ?? []).map((p) => [p.area, p.level])),
  };
}
