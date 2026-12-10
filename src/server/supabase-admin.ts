import { createClient } from '@supabase/supabase-js';
import type { AdminDeps, AdminPort, Permissions } from './admin.ts';

export interface AdminEnv {
  PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  /** Where invite links point. Set it on preview deploys; defaults to the built site. */
  SITE_URL?: string;
}

/**
 * The real AdminPort, backed by Supabase with the secret key. Server-only:
 * never import this from anything that runs in the browser.
 */
export function createAdminPort(env: AdminEnv, fetchImpl: typeof fetch = fetch): AdminPort | null {
  const url = env.PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: fetchImpl },
  });

  return {
    async userFromToken(token) {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user?.email) return null;
      return { id: data.user.id, email: data.user.email };
    },

    async isAdmin(userId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('is_admin')
        .eq('id', userId)
        .maybeSingle<{ is_admin: boolean }>();
      if (error) throw new Error(error.message);
      return data?.is_admin === true;
    },

    async hasProfileWithEmail(email) {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', email)
        .limit(1);
      if (error) throw new Error(error.message);
      return data.length > 0;
    },

    async inviteByEmail(email, redirectTo) {
      const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, { redirectTo });
      if (error) {
        // Only this code means "already has an account". Other refusals (such as
        // an Auth setting) must surface as errors, not as "Already has access".
        if (error.code === 'email_exists') return null;
        throw new Error(error.message);
      }
      return { id: data.user.id };
    },

    async setPermissions(userId, permissions: Permissions) {
      const rows = Object.entries(permissions).map(([area, level]) => ({
        user_id: userId,
        area,
        level,
      }));
      if (rows.length === 0) return;
      const { error } = await supabase.from('area_permissions').upsert(rows);
      if (error) throw new Error(error.message);
    },

    async deleteUser(userId) {
      const { data, error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId)
        .select('id');
      if (error) throw new Error(error.message);
      const hadProfile = data.length > 0;
      // Delete the account even when the profile is already gone, so a removal
      // that failed halfway can be retried instead of leaving a stuck account.
      const removed = await supabase.auth.admin.deleteUser(userId);
      if (removed.error) {
        if (removed.error.status === 404) return hadProfile;
        throw new Error(removed.error.message);
      }
      return true;
    },
  };
}

/** Dependencies for the user-management handlers, or null until Supabase is set up. */
export function adminDepsFromEnv(env: AdminEnv, builtSite: string): AdminDeps | null {
  const port = createAdminPort(env);
  return port ? { port, siteUrl: env.SITE_URL || builtSite } : null;
}
