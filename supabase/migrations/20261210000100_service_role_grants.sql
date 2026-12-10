-- The Worker's user-management endpoints act as service_role (the secret key).
-- Hosted Supabase grants it everything on public tables by default. Narrow
-- that to what the endpoints use, so a leaked key can do less damage.
revoke all on public.profiles, public.area_permissions from service_role;

-- Look up profiles (admin check, duplicate email) and remove a user's profile,
-- which cascades to their permissions.
grant select, delete on public.profiles to service_role;

-- Record a newly invited user's permissions (upsert).
grant select, insert, update on public.area_permissions to service_role;
