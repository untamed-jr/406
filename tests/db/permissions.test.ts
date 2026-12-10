import type { PGlite, PGliteInterface } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { asSuperuser, asUser, createTestDb, createUser } from './harness.ts';

const ADMIN_A = '00000000-0000-4000-8000-00000000000a';
const ADMIN_B = '00000000-0000-4000-8000-00000000000b';
const EDITOR = '00000000-0000-4000-8000-0000000000e1';
const UPLOADER = '00000000-0000-4000-8000-0000000000c1';

let template: PGlite;
let db: PGliteInterface;

async function grant(userId: string, area: string, level: string): Promise<void> {
  await asSuperuser(db);
  await db.query('insert into public.area_permissions (user_id, area, level) values ($1, $2, $3)', [
    userId,
    area,
    level,
  ]);
}

async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

// Build the database once, then give every test its own copy.
beforeAll(async () => {
  template = await createTestDb();
  db = template;
  await createUser(db, ADMIN_A, { admin: true });
  await createUser(db, EDITOR);
  await createUser(db, UPLOADER);
  await grant(EDITOR, 'events', 'edit');
  await grant(UPLOADER, 'photos', 'upload');
  await asSuperuser(db);
});

beforeEach(async () => {
  db = await template.clone();
});

describe('row-level security', () => {
  it('is enabled on every table in the public schema', async () => {
    await asSuperuser(db);
    const tables = await rows<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' order by c.relname`,
    );
    expect(tables.length).toBeGreaterThan(0);
    expect(tables.filter((t) => !t.relrowsecurity)).toEqual([]);
  });

  it('actually filters rows (guards against a vacuous harness)', async () => {
    await asUser(db, EDITOR);
    const before = await rows('select id from public.profiles');
    await asSuperuser(db);
    await db.exec('alter table public.profiles disable row level security');
    await asUser(db, EDITOR);
    const after = await rows('select id from public.profiles');
    expect(before).toHaveLength(1);
    expect(after).toHaveLength(3);
  });
});

describe('profiles', () => {
  it('lets a user see only their own profile', async () => {
    await asUser(db, EDITOR);
    expect(await rows<{ id: string }>('select id from public.profiles')).toEqual([{ id: EDITOR }]);
  });

  it('lets an admin see every profile', async () => {
    await asUser(db, ADMIN_A);
    expect(await rows('select id from public.profiles')).toHaveLength(3);
  });

  it('creates a non-admin profile with no permissions for a new auth user', async () => {
    const id = '00000000-0000-4000-8000-0000000000f1';
    await createUser(db, id);
    await asSuperuser(db);
    expect(await rows('select is_admin, email from public.profiles where id = $1', [id])).toEqual([
      { is_admin: false, email: `${id}@example.com` },
    ]);
    expect(await rows('select * from public.area_permissions where user_id = $1', [id])).toEqual(
      [],
    );
  });

  it('does not let a non-admin promote themselves', async () => {
    await asUser(db, EDITOR);
    await db.query('update public.profiles set is_admin = true where id = $1', [EDITOR]);
    await asSuperuser(db);
    expect(await rows('select is_admin from public.profiles where id = $1', [EDITOR])).toEqual([
      { is_admin: false },
    ]);
  });

  it('does not let anyone change a profile email or id directly', async () => {
    await asUser(db, ADMIN_A);
    await expect(
      db.query("update public.profiles set email = 'x@example.com' where id = $1", [EDITOR]),
    ).rejects.toThrow(/permission denied/);
  });

  it('shows anonymous visitors nothing', async () => {
    await asUser(db, null);
    await expect(db.query('select * from public.profiles')).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from public.area_permissions')).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe('last admin protection', () => {
  it('refuses to demote the last admin', async () => {
    await asUser(db, ADMIN_A);
    await expect(
      db.query('update public.profiles set is_admin = false where id = $1', [ADMIN_A]),
    ).rejects.toThrow('At least one admin is required');
  });

  it('refuses to delete the last admin', async () => {
    await asSuperuser(db);
    await expect(db.query('delete from auth.users where id = $1', [ADMIN_A])).rejects.toThrow(
      'At least one admin is required',
    );
  });

  it('allows demoting an admin while another admin remains', async () => {
    await createUser(db, ADMIN_B, { admin: true });
    await asUser(db, ADMIN_A);
    await db.query('update public.profiles set is_admin = false where id = $1', [ADMIN_A]);
    await asSuperuser(db);
    expect(await rows('select id from public.profiles where is_admin')).toEqual([{ id: ADMIN_B }]);
  });
});

describe('area permissions', () => {
  it('does not let a non-admin grant themselves access', async () => {
    await asUser(db, EDITOR);
    await expect(
      db.query("insert into public.area_permissions values ($1, 'newsletters', 'edit')", [EDITOR]),
    ).rejects.toThrow(/row-level security/);
  });

  it('does not let a non-admin raise their own level', async () => {
    await asUser(db, UPLOADER);
    await db.query("update public.area_permissions set level = 'edit' where user_id = $1", [
      UPLOADER,
    ]);
    await asSuperuser(db);
    expect(
      await rows('select level from public.area_permissions where user_id = $1', [UPLOADER]),
    ).toEqual([{ level: 'upload' }]);
  });

  it('lets a user see only their own permissions', async () => {
    await asUser(db, EDITOR);
    expect(await rows('select user_id, area, level from public.area_permissions')).toEqual([
      { user_id: EDITOR, area: 'events', level: 'edit' },
    ]);
  });

  it('lets an admin grant, change and revoke access', async () => {
    await asUser(db, ADMIN_A);
    await db.query("insert into public.area_permissions values ($1, 'calendar', 'view')", [EDITOR]);
    await db.query(
      "update public.area_permissions set level = 'edit' where user_id = $1 and area = 'calendar'",
      [EDITOR],
    );
    expect(
      await rows(
        "select level from public.area_permissions where user_id = $1 and area = 'calendar'",
        [EDITOR],
      ),
    ).toEqual([{ level: 'edit' }]);
    await db.query('delete from public.area_permissions where user_id = $1', [EDITOR]);
    expect(
      await rows('select * from public.area_permissions where user_id = $1', [EDITOR]),
    ).toEqual([]);
  });

  it('rejects the upload level outside photos', async () => {
    await asUser(db, ADMIN_A);
    await expect(
      db.query("insert into public.area_permissions values ($1, 'events', 'upload')", [UPLOADER]),
    ).rejects.toThrow(/upload_only_for_photos/);
  });
});

describe('has_access', () => {
  async function check(userId: string, area: string, level: string): Promise<boolean> {
    await asUser(db, userId);
    const [row] = await rows<{ ok: boolean }>('select public.has_access($1, $2) as ok', [
      area,
      level,
    ]);
    return row?.ok ?? false;
  }

  it.each([
    // [who, area, asked level, expected]
    [EDITOR, 'events', 'view', true],
    [EDITOR, 'events', 'edit', true],
    [EDITOR, 'events', 'upload', false],
    [EDITOR, 'newsletters', 'view', false],
    [UPLOADER, 'photos', 'upload', true],
    [UPLOADER, 'photos', 'view', false],
    [UPLOADER, 'photos', 'edit', false],
    [UPLOADER, 'events', 'view', false],
    [ADMIN_A, 'newsletters', 'edit', true],
    [ADMIN_A, 'photos', 'upload', true],
  ])('%s on %s asking %s → %s', async (who, area, level, expected) => {
    expect(await check(who, area, level)).toBe(expected);
  });

  it('grants upload on photos to photo editors', async () => {
    await grant(EDITOR, 'photos', 'edit');
    expect(await check(EDITOR, 'photos', 'upload')).toBe(true);
  });

  it('is not callable by anonymous visitors, but keepalive is', async () => {
    await asUser(db, null);
    await expect(db.query("select public.has_access('events', 'view')")).rejects.toThrow(
      /permission denied/,
    );
    expect(await rows('select public.keepalive() as ok')).toEqual([{ ok: true }]);
  });
});
