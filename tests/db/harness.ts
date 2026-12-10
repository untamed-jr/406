import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite, type PGliteInterface } from '@electric-sql/pglite';

const MIGRATIONS_DIR = 'supabase/migrations';

/** A fresh in-memory Postgres with the Supabase stub and every migration applied. */
export async function createTestDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync('tests/db/supabase-stub.sql', 'utf8'));
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  }
  return db;
}

/** Creates an auth user (which creates its profile through the trigger). */
export async function createUser(
  db: PGliteInterface,
  id: string,
  options: { admin?: boolean } = {},
): Promise<void> {
  await asSuperuser(db);
  await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${id}@example.com`]);
  if (options.admin) {
    await db.query('update public.profiles set is_admin = true where id = $1', [id]);
  }
}

/** Acts as a signed-in user (id) or as an anonymous visitor (null), like a Supabase request. */
export async function asUser(db: PGliteInterface, id: string | null): Promise<void> {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']);
  await db.exec(id ? 'set role authenticated' : 'set role anon');
}

/** Acts as the Worker with the secret key (service_role bypasses row-level security). */
export async function asServiceRole(db: PGliteInterface): Promise<void> {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  await db.exec('set role service_role');
}

export async function asSuperuser(db: PGliteInterface): Promise<void> {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
}
