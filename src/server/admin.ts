import { z } from 'zod';
import { AREAS, levelsFor, type AccessLevel, type Area } from '../lib/permissions.ts';

/** An error the API turns into a JSON response with this status. */
export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export type Permissions = Partial<Record<Area, AccessLevel>>;

/**
 * Everything the user-management endpoints need from Supabase. The real
 * implementation (`createAdminPort`) uses the secret key; tests use a fake.
 */
export interface AdminPort {
  /** The signed-in user behind an access token, or null if the token is invalid. */
  userFromToken(token: string): Promise<{ id: string; email: string } | null>;
  isAdmin(userId: string): Promise<boolean>;
  hasProfileWithEmail(email: string): Promise<boolean>;
  /** Sends the invite email. Returns null when the email already has an account. */
  inviteByEmail(email: string, redirectTo: string): Promise<{ id: string } | null>;
  setPermissions(userId: string, permissions: Permissions): Promise<void>;
  /**
   * Removes the user's profile (and so their permissions), then their account,
   * even if the profile was already gone. Returns false if neither existed.
   * Throws with the database message if a trigger refuses the delete.
   */
  deleteUser(userId: string): Promise<boolean>;
}

export interface AdminDeps {
  port: AdminPort;
  /** Absolute origin of the site, e.g. https://example.org. */
  siteUrl: string;
}

const areaIds = AREAS.map((a) => a.id) as [Area, ...Area[]];

export const InviteInput = z.object({
  email: z
    .string({ error: 'Enter a valid email address.' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Enter a valid email address.' })),
  permissions: z
    .partialRecord(z.enum(areaIds), z.enum(['view', 'edit', 'upload']))
    .default({})
    .superRefine((perms, ctx) => {
      for (const [area, level] of Object.entries(perms) as [Area, AccessLevel][]) {
        if (!levelsFor(area).includes(level)) {
          ctx.addIssue({
            code: 'custom',
            path: [area],
            message: `"${level}" isn't available for ${area}.`,
          });
        }
      }
    }),
});
export type InviteInput = z.infer<typeof InviteInput>;

const LAST_ADMIN = 'At least one admin is required';

/** Resolves the caller from the `Authorization: Bearer` header and requires admin. */
export async function requireAdmin(
  request: Request,
  deps: AdminDeps,
): Promise<{ id: string; email: string }> {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match?.[1]) throw new HttpError(401, 'Sign in first.');
  const user = await deps.port.userFromToken(match[1]);
  if (!user) throw new HttpError(401, 'Your session has expired. Sign in again.');
  if (!(await deps.port.isAdmin(user.id))) {
    throw new HttpError(403, "You don't have access to manage users.");
  }
  return user;
}

/** Validates the input, sends the invite email and records the new user's permissions. */
export async function inviteUser(input: unknown, deps: AdminDeps): Promise<{ id: string }> {
  const parsed = InviteInput.safeParse(input);
  if (!parsed.success) {
    throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid request.');
  }
  const { email, permissions } = parsed.data;
  if (await deps.port.hasProfileWithEmail(email)) {
    throw new HttpError(409, 'Already has access.');
  }
  const redirectTo = new URL('/admin', deps.siteUrl).toString();
  const invited = await deps.port.inviteByEmail(email, redirectTo);
  if (!invited) throw new HttpError(409, 'Already has access.');
  try {
    await deps.port.setPermissions(invited.id, permissions);
  } catch (error) {
    console.error('admin api: permissions not saved after invite:', error);
    throw new HttpError(
      500,
      "The invite was sent, but the permissions weren't saved. Set them from the user list.",
    );
  }
  return invited;
}

const Uuid = z.uuid();

/** Removes a user's account and all their permissions. Admins can't remove themselves. */
export async function removeUser(
  targetId: string,
  adminId: string,
  deps: AdminDeps,
): Promise<void> {
  if (!Uuid.safeParse(targetId).success) throw new HttpError(400, 'Unknown user.');
  if (targetId === adminId) {
    throw new HttpError(400, "You can't remove your own access. Ask another admin.");
  }
  let found: boolean;
  try {
    found = await deps.port.deleteUser(targetId);
  } catch (error) {
    if (error instanceof Error && error.message.includes(LAST_ADMIN)) {
      throw new HttpError(409, `${LAST_ADMIN}.`);
    }
    throw error;
  }
  if (!found) throw new HttpError(404, 'Unknown user.');
}

const NO_STORE = { 'cache-control': 'no-store' };

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

/** Turns any thrown value into the JSON response the dashboard expects. */
export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  console.error('admin api:', error);
  return json({ error: 'Something went wrong. Try again.' }, 500);
}

function notConfigured(): HttpError {
  return new HttpError(503, 'User management is not set up yet.');
}

/** POST /api/admin/invite with `{ email, permissions }`. */
export async function handleInvite(request: Request, deps: AdminDeps | null): Promise<Response> {
  try {
    if (!deps) throw notConfigured();
    await requireAdmin(request, deps);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new HttpError(400, 'Invalid request.');
    }
    return json(await inviteUser(body, deps), 201);
  } catch (error) {
    return errorResponse(error);
  }
}

/** DELETE /api/admin/users/:id */
export async function handleRemove(
  request: Request,
  targetId: string | undefined,
  deps: AdminDeps | null,
): Promise<Response> {
  try {
    if (!deps) throw notConfigured();
    const admin = await requireAdmin(request, deps);
    await removeUser(targetId ?? '', admin.id, deps);
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
