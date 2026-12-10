import type { PGlite, PGliteInterface } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { asServiceRole, asSuperuser, createTestDb, createUser } from './harness.ts';

// What the Worker's user-management endpoints do with the secret key.
const ADMIN_A = '00000000-0000-4000-8000-00000000000a';
const ADMIN_B = '00000000-0000-4000-8000-00000000000b';
const MEMBER = '00000000-0000-4000-8000-0000000000d1';

let template: PGlite;
let db: PGliteInterface;

async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

beforeAll(async () => {
  template = await createTestDb();
  db = template;
  await createUser(db, ADMIN_A, { admin: true });
  await createUser(db, MEMBER);
  await db.query(
    "insert into public.area_permissions (user_id, area, level) values ($1, 'events', 'edit')",
    [MEMBER],
  );
});

beforeEach(async () => {
  db = await template.clone();
  await asServiceRole(db);
});

describe('service role (secret key)', () => {
  it('can find a profile by email and check admin status', async () => {
    const found = await rows<{ id: string; is_admin: boolean }>(
      'select id, is_admin from public.profiles where email = $1',
      [`${ADMIN_A}@example.com`],
    );
    expect(found).toEqual([{ id: ADMIN_A, is_admin: true }]);
  });

  it("can record an invited user's permissions", async () => {
    await asSuperuser(db);
    const invited = '00000000-0000-4000-8000-0000000000f1';
    await db.query('insert into auth.users (id, email) values ($1, $2)', [
      invited,
      'invited@example.com',
    ]);
    await asServiceRole(db);
    await db.query(
      `insert into public.area_permissions (user_id, area, level)
       values ($1, 'photos', 'upload'), ($1, 'calendar', 'view')
       on conflict (user_id, area) do update set level = excluded.level`,
      [invited],
    );
    const granted = await rows(
      'select area, level from public.area_permissions where user_id = $1 order by area',
      [invited],
    );
    expect(granted).toEqual([
      { area: 'calendar', level: 'view' },
      { area: 'photos', level: 'upload' },
    ]);
  });

  it("removes a user's profile and, with it, their permissions", async () => {
    const deleted = await rows('delete from public.profiles where id = $1 returning id', [MEMBER]);
    expect(deleted).toHaveLength(1);
    expect(
      await rows('select 1 from public.area_permissions where user_id = $1', [MEMBER]),
    ).toEqual([]);
  });

  it('still refuses to remove the last admin', async () => {
    await expect(db.query('delete from public.profiles where id = $1', [ADMIN_A])).rejects.toThrow(
      'At least one admin is required',
    );
  });

  it('can remove an admin while another admin remains', async () => {
    await asSuperuser(db);
    await createUser(db, ADMIN_B, { admin: true });
    await asServiceRole(db);
    const deleted = await rows('delete from public.profiles where id = $1 returning id', [ADMIN_A]);
    expect(deleted).toHaveLength(1);
  });

  it('cannot change profiles, which only admins do from the dashboard', async () => {
    await expect(
      db.query('update public.profiles set is_admin = true where id = $1', [MEMBER]),
    ).rejects.toThrow('permission denied');
    await expect(
      db.query("insert into public.profiles (id, email) values ($1, 'x@example.com')", [MEMBER]),
    ).rejects.toThrow('permission denied');
  });

  it('cannot delete permissions directly (removing the profile does that)', async () => {
    await expect(
      db.query('delete from public.area_permissions where user_id = $1', [MEMBER]),
    ).rejects.toThrow('permission denied');
  });
});
