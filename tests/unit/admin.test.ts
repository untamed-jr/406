import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HttpError,
  handleInvite,
  handleRemove,
  inviteUser,
  removeUser,
  requireAdmin,
  type AdminDeps,
  type AdminPort,
  type Permissions,
} from '../../src/server/admin.ts';

const ADMIN = '00000000-0000-4000-8000-00000000000a';
const MEMBER = '00000000-0000-4000-8000-0000000000d1';
const NEW_USER = '00000000-0000-4000-8000-0000000000f1';
const SITE = 'https://lodge.example.org';

type Fake = AdminPort & {
  invites: { email: string; redirectTo: string }[];
  permissions: Map<string, Permissions>;
  deleted: string[];
};

function fakePort(): Fake {
  const tokens = new Map([
    ['admin-token', { id: ADMIN, email: 'admin@example.com' }],
    ['member-token', { id: MEMBER, email: 'member@example.com' }],
  ]);
  const profiles = new Map([
    [ADMIN, { email: 'admin@example.com', isAdmin: true }],
    [MEMBER, { email: 'member@example.com', isAdmin: false }],
  ]);
  const fake: Fake = {
    invites: [],
    permissions: new Map(),
    deleted: [],
    userFromToken: async (token) => tokens.get(token) ?? null,
    isAdmin: async (id) => profiles.get(id)?.isAdmin === true,
    hasProfileWithEmail: async (email) => [...profiles.values()].some((p) => p.email === email),
    inviteByEmail: async (email, redirectTo) => {
      fake.invites.push({ email, redirectTo });
      return { id: NEW_USER };
    },
    setPermissions: async (id, permissions) => {
      fake.permissions.set(id, permissions);
    },
    deleteUser: async (id) => {
      if (!profiles.has(id)) return false;
      profiles.delete(id);
      fake.deleted.push(id);
      return true;
    },
  };
  return fake;
}

function request(token?: string, body?: unknown, method = 'POST'): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request(`${SITE}/api/admin/invite`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function rejection(promise: Promise<unknown>): Promise<HttpError> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpError);
  return error as HttpError;
}

let port: Fake;
let deps: AdminDeps;

beforeEach(() => {
  port = fakePort();
  deps = { port, siteUrl: SITE };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('requireAdmin', () => {
  it('answers 401 without a bearer token', async () => {
    expect((await rejection(requireAdmin(request(), deps))).status).toBe(401);
    const basic = new Request(SITE, { headers: { authorization: 'Basic abc' } });
    expect((await rejection(requireAdmin(basic, deps))).status).toBe(401);
  });

  it('answers 401 for an expired or invalid token', async () => {
    const error = await rejection(requireAdmin(request('stale-token'), deps));
    expect(error.status).toBe(401);
    expect(error.message).toBe('Your session has expired. Sign in again.');
  });

  it('answers 403 for a signed-in member who is not an admin', async () => {
    const error = await rejection(requireAdmin(request('member-token'), deps));
    expect(error.status).toBe(403);
    expect(error.message).toBe("You don't have access to manage users.");
  });

  it('returns the admin', async () => {
    await expect(requireAdmin(request('admin-token'), deps)).resolves.toEqual({
      id: ADMIN,
      email: 'admin@example.com',
    });
  });
});

describe('inviteUser', () => {
  it('sends the invite with a link back to the dashboard, then saves permissions', async () => {
    const result = await inviteUser(
      { email: 'new@example.com', permissions: { events: 'edit', photos: 'upload' } },
      deps,
    );
    expect(result).toEqual({ id: NEW_USER });
    expect(port.invites).toEqual([{ email: 'new@example.com', redirectTo: `${SITE}/admin` }]);
    expect(port.permissions.get(NEW_USER)).toEqual({ events: 'edit', photos: 'upload' });
  });

  it('normalizes the email and allows inviting with no permissions yet', async () => {
    await inviteUser({ email: '  New@Example.COM ' }, deps);
    expect(port.invites[0]?.email).toBe('new@example.com');
    expect(port.permissions.get(NEW_USER)).toEqual({});
  });

  it.each([
    [{ email: 'not-an-email' }, 'Enter a valid email address.'],
    [{}, 'Enter a valid email address.'],
    [{ email: 'a@example.com', permissions: { treasury: 'view' } }, undefined],
    [{ email: 'a@example.com', permissions: { events: 'admin' } }, undefined],
    [
      { email: 'a@example.com', permissions: { events: 'upload' } },
      `"upload" isn't available for events.`,
    ],
    [null, undefined],
  ])('answers 400 for invalid input %j', async (input, message) => {
    const error = await rejection(inviteUser(input, deps));
    expect(error.status).toBe(400);
    if (message) expect(error.message).toBe(message);
    expect(port.invites).toEqual([]);
  });

  it('answers 409 when the email already has access, in any letter case', async () => {
    const error = await rejection(inviteUser({ email: 'Member@Example.com' }, deps));
    expect(error.status).toBe(409);
    expect(error.message).toBe('Already has access.');
    expect(port.invites).toEqual([]);
  });

  it('answers 409 when Supabase already has an account for the email', async () => {
    port.inviteByEmail = async () => null;
    expect((await rejection(inviteUser({ email: 'new@example.com' }, deps))).status).toBe(409);
  });

  it('says plainly when the invite went out but permissions were not saved', async () => {
    port.setPermissions = async () => {
      throw new Error('network down');
    };
    const error = await rejection(
      inviteUser({ email: 'new@example.com', permissions: { calendar: 'view' } }, deps),
    );
    expect(error.status).toBe(500);
    expect(error.message).toBe(
      "The invite was sent, but the permissions weren't saved. Set them from the user list.",
    );
  });
});

describe('removeUser', () => {
  it('removes another user', async () => {
    await removeUser(MEMBER, ADMIN, deps);
    expect(port.deleted).toEqual([MEMBER]);
  });

  it('answers 400 when an admin tries to remove themselves', async () => {
    const error = await rejection(removeUser(ADMIN, ADMIN, deps));
    expect(error.status).toBe(400);
    expect(error.message).toBe("You can't remove your own access. Ask another admin.");
    expect(port.deleted).toEqual([]);
  });

  it('answers 400 for something that is not a user id', async () => {
    expect((await rejection(removeUser('../profiles', ADMIN, deps))).status).toBe(400);
  });

  it('answers 404 for an unknown user', async () => {
    const unknown = '00000000-0000-4000-8000-000000000999';
    expect((await rejection(removeUser(unknown, ADMIN, deps))).status).toBe(404);
  });

  it('answers 409 with the database message when the last admin would be removed', async () => {
    port.deleteUser = async () => {
      throw new Error('At least one admin is required');
    };
    const error = await rejection(removeUser(MEMBER, ADMIN, deps));
    expect(error.status).toBe(409);
    expect(error.message).toBe('At least one admin is required.');
  });
});

describe('handlers', () => {
  it('answer 503 until Supabase is configured', async () => {
    const response = await handleInvite(request('admin-token', { email: 'a@example.com' }), null);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'User management is not set up yet.' });
    expect((await handleRemove(request('admin-token'), MEMBER, null)).status).toBe(503);
  });

  it('invite: 201 with the new id, never cached', async () => {
    const response = await handleInvite(request('admin-token', { email: 'a@example.com' }), deps);
    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ id: NEW_USER });
  });

  it('invite: checks the caller before reading the body', async () => {
    const response = await handleInvite(request('member-token', 'not json'), deps);
    expect(response.status).toBe(403);
  });

  it('invite: 400 for a body that is not JSON', async () => {
    const response = await handleInvite(request('admin-token', '{oops'), deps);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid request.' });
  });

  it('remove: 204, and 401 without a token', async () => {
    expect(
      (await handleRemove(request('admin-token', undefined, 'DELETE'), MEMBER, deps)).status,
    ).toBe(204);
    expect((await handleRemove(request(undefined, undefined, 'DELETE'), MEMBER, deps)).status).toBe(
      401,
    );
  });

  it('hides unexpected errors behind a generic message', async () => {
    port.userFromToken = async () => {
      throw new Error('connection string with details');
    };
    const response = await handleRemove(request('admin-token'), MEMBER, deps);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Something went wrong. Try again.' });
  });
});
