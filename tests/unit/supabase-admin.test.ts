import { describe, expect, it } from 'vitest';
import { removeUser } from '../../src/server/admin.ts';
import { adminDepsFromEnv, createAdminPort } from '../../src/server/supabase-admin.ts';

const URL_BASE = 'https://project-ref.supabase.example';
const ENV = { PUBLIC_SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: 'test-secret-key' };
const USER_ID = '00000000-0000-4000-8000-0000000000d1';

type Call = { method: string; path: string; body: unknown };
type Route = (call: Call) => Response | undefined;

/** A fetch that records every request and answers from the given routes (404 otherwise). */
function stubFetch(...routes: Route[]): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = await request.text();
    const call = {
      method: request.method,
      path: url.pathname + url.search,
      body: text ? JSON.parse(text) : null,
    };
    calls.push(call);
    for (const route of routes) {
      const response = route(call);
      if (response) return response;
    }
    return Response.json({ message: 'not found' }, { status: 404 });
  }) as typeof fetch;
  return { fetch: fetchImpl, calls };
}

describe('createAdminPort', () => {
  it('is null until the URL and secret key are both set', () => {
    expect(createAdminPort({})).toBeNull();
    expect(createAdminPort({ PUBLIC_SUPABASE_URL: URL_BASE })).toBeNull();
    expect(adminDepsFromEnv({ SUPABASE_SECRET_KEY: 'x' }, 'https://example.org')).toBeNull();
    expect(adminDepsFromEnv(ENV, 'https://example.org')?.siteUrl).toBe('https://example.org');
    const preview = { ...ENV, SITE_URL: 'https://preview.example.org' };
    expect(adminDepsFromEnv(preview, 'https://example.org')?.siteUrl).toBe(
      'https://preview.example.org',
    );
  });

  it('sends the invite with the dashboard as the link target', async () => {
    const { fetch, calls } = stubFetch((c) =>
      c.path.startsWith('/auth/v1/invite')
        ? Response.json({ id: 'new-id', email: 'new@example.com' })
        : undefined,
    );
    const port = createAdminPort(ENV, fetch);
    const result = await port?.inviteByEmail('new@example.com', 'https://example.org/admin');
    expect(result).toEqual({ id: 'new-id' });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe('POST');
    const sent = new URL(calls[0]?.path ?? '', URL_BASE);
    expect(sent.pathname).toBe('/auth/v1/invite');
    expect(sent.searchParams.get('redirect_to')).toBe('https://example.org/admin');
    expect(calls[0]?.body).toMatchObject({ email: 'new@example.com' });
  });

  // Supabase Auth's error formats: current servers send `code` with an API
  // version header; older ones send `error_code`.
  const authError = (code: string, msg: string) =>
    Response.json(
      { code, msg },
      { status: 422, headers: { 'x-supabase-api-version': '2024-01-01' } },
    );
  const legacyAuthError = (code: string, msg: string) =>
    Response.json({ error_code: code, msg, code: 422 }, { status: 422 });

  it.each([authError, legacyAuthError])(
    'reports an existing account as null, so the API answers 409 (%#)',
    async (respond) => {
      const { fetch } = stubFetch(() => respond('email_exists', 'A user with this email exists'));
      await expect(
        createAdminPort(ENV, fetch)?.inviteByEmail('a@example.com', 'x'),
      ).resolves.toBeNull();
    },
  );

  it.each([authError, legacyAuthError])(
    'does not mistake other Auth refusals for an existing account (%#)',
    async (respond) => {
      const { fetch } = stubFetch(() => respond('signup_disabled', 'Signups not allowed'));
      await expect(
        createAdminPort(ENV, fetch)?.inviteByEmail('a@example.com', 'x'),
      ).rejects.toThrow('Signups not allowed');
    },
  );

  it('writes permissions as one upsert and skips an empty set', async () => {
    const { fetch, calls } = stubFetch((c) =>
      c.path.startsWith('/rest/v1/area_permissions')
        ? new Response(null, { status: 201 })
        : undefined,
    );
    const port = createAdminPort(ENV, fetch);
    await port?.setPermissions(USER_ID, {});
    expect(calls).toEqual([]);
    await port?.setPermissions(USER_ID, { photos: 'upload', calendar: 'view' });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.body).toEqual([
      { user_id: USER_ID, area: 'photos', level: 'upload' },
      { user_id: USER_ID, area: 'calendar', level: 'view' },
    ]);
  });

  it('removes the profile first, then the account', async () => {
    const { fetch, calls } = stubFetch(
      (c) =>
        c.path.startsWith('/rest/v1/profiles') ? Response.json([{ id: USER_ID }]) : undefined,
      (c) => (c.path.startsWith('/auth/v1/admin/users/') ? Response.json({}) : undefined),
    );
    await expect(createAdminPort(ENV, fetch)?.deleteUser(USER_ID)).resolves.toBe(true);
    const steps = calls.map((c) => `${c.method} ${new URL(c.path, URL_BASE).pathname}`);
    // supabase-js may read the user before deleting it; what matters is the order.
    expect(steps[0]).toBe('DELETE /rest/v1/profiles');
    expect(steps.at(-1)).toBe(`DELETE /auth/v1/admin/users/${USER_ID}`);
    expect(calls[0]?.path).toContain(`id=eq.${USER_ID}`);
  });

  it('answers false only when neither the profile nor the account exists', async () => {
    const { fetch } = stubFetch((c) =>
      c.path.startsWith('/rest/v1/profiles') ? Response.json([]) : undefined,
    );
    await expect(createAdminPort(ENV, fetch)?.deleteUser(USER_ID)).resolves.toBe(false);
  });

  it('finishes a removal that failed halfway (profile gone, account left)', async () => {
    const { fetch, calls } = stubFetch(
      (c) => (c.path.startsWith('/rest/v1/profiles') ? Response.json([]) : undefined),
      (c) => (c.path.startsWith('/auth/v1/admin/users/') ? Response.json({}) : undefined),
    );
    await expect(createAdminPort(ENV, fetch)?.deleteUser(USER_ID)).resolves.toBe(true);
    expect(calls.at(-1)?.method).toBe('DELETE');
    expect(calls.at(-1)?.path).toBe(`/auth/v1/admin/users/${USER_ID}`);
  });

  it('throws when the account delete fails, so the admin can retry', async () => {
    const { fetch } = stubFetch(
      (c) =>
        c.path.startsWith('/rest/v1/profiles') ? Response.json([{ id: USER_ID }]) : undefined,
      () => Response.json({ code: 'unexpected_failure', msg: 'Database error' }, { status: 500 }),
    );
    await expect(createAdminPort(ENV, fetch)?.deleteUser(USER_ID)).rejects.toThrow();
  });

  it("passes the database's last-admin refusal through to a 409", async () => {
    const { fetch, calls } = stubFetch(() =>
      Response.json(
        { code: 'P0001', message: 'At least one admin is required', details: null, hint: null },
        { status: 400 },
      ),
    );
    const port = createAdminPort(ENV, fetch);
    if (!port) throw new Error('expected a configured port');
    const deps = { port, siteUrl: 'https://example.org' };
    const error = await removeUser(USER_ID, '00000000-0000-4000-8000-00000000000a', deps).catch(
      (e: unknown) => e,
    );
    expect(error).toMatchObject({ status: 409, message: 'At least one admin is required.' });
    expect(calls).toHaveLength(1);
  });

  it('resolves a valid token to its user and an invalid one to null', async () => {
    const { fetch } = stubFetch((c) =>
      c.path === '/auth/v1/user'
        ? Response.json({ id: USER_ID, email: 'member@example.com', aud: 'authenticated' })
        : undefined,
    );
    await expect(createAdminPort(ENV, fetch)?.userFromToken('good')).resolves.toEqual({
      id: USER_ID,
      email: 'member@example.com',
    });
    const denied = stubFetch(() =>
      Response.json({ code: 'bad_jwt', msg: 'invalid JWT' }, { status: 403 }),
    );
    await expect(createAdminPort(ENV, denied.fetch)?.userFromToken('bad')).resolves.toBeNull();
  });

  it('reads admin status from the profile', async () => {
    const { fetch, calls } = stubFetch((c) =>
      c.path.startsWith('/rest/v1/profiles') ? Response.json({ is_admin: true }) : undefined,
    );
    await expect(createAdminPort(ENV, fetch)?.isAdmin(USER_ID)).resolves.toBe(true);
    expect(calls[0]?.path).toContain(`id=eq.${USER_ID}`);
  });
});
