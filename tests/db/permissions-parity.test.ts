import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  AREAS,
  hasAccess,
  type AccessLevel,
  type Area,
  type SessionUser,
} from '../../src/lib/permissions.ts';
import { asSuperuser, asUser, createTestDb, createUser } from './harness.ts';

// Every (area, held level) combination the database allows, plus admins and no access.
const ALL_LEVELS: AccessLevel[] = ['view', 'edit', 'upload'];
const AREA_IDS: Area[] = AREAS.map((a) => a.id);

type Case = { id: string; user: SessionUser };

let db: PGlite;
const cases: Case[] = [];

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

beforeAll(async () => {
  db = await createTestDb();
  let n = 1;
  const admin = uuid(n++);
  await createUser(db, admin, { admin: true });
  cases.push({ id: admin, user: { id: admin, email: '', isAdmin: true, permissions: {} } });
  const nobody = uuid(n++);
  await createUser(db, nobody);
  cases.push({ id: nobody, user: { id: nobody, email: '', isAdmin: false, permissions: {} } });
  for (const area of AREA_IDS) {
    for (const level of ALL_LEVELS) {
      if (level === 'upload' && area !== 'photos') continue;
      const id = uuid(n++);
      await createUser(db, id);
      await asSuperuser(db);
      await db.query('insert into public.area_permissions values ($1, $2, $3)', [id, area, level]);
      cases.push({ id, user: { id, email: '', isAdmin: false, permissions: { [area]: level } } });
    }
  }
});

describe('hasAccess matches the database', () => {
  it('for every user, area and requested level', async () => {
    const mismatches: string[] = [];
    for (const { id, user } of cases) {
      await asUser(db, id);
      for (const area of AREA_IDS) {
        for (const level of ALL_LEVELS) {
          const { rows } = await db.query<{ ok: boolean }>(
            'select public.has_access($1, $2) as ok',
            [area, level],
          );
          const sql = rows[0]?.ok;
          const ts = hasAccess(user, area, level);
          if (sql !== ts)
            mismatches.push(
              `${JSON.stringify(user.permissions)} ${area}/${level}: sql=${sql} ts=${ts}`,
            );
        }
      }
    }
    expect(cases.length).toBe(2 + AREA_IDS.length * 2 + 1);
    expect(mismatches).toEqual([]);
  });
});
