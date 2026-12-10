-- Users and per-area permissions for the admin dashboard.
--
-- Access is by invitation only. Admins have full access. Everyone else gets a
-- level per area: view, edit, or (photos only) upload. Row-level security is the
-- real boundary: the dashboard UI only mirrors these rules.

-- Types ---------------------------------------------------------------------

create type public.area as enum (
    'events', 'newsletters', 'calendar', 'photos', 'social', 'history', 'site'
);

create type public.access_level as enum ('view', 'edit', 'upload');

-- Tables --------------------------------------------------------------------

create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    email text not null,
    display_name text,
    is_admin boolean not null default false,
    created_at timestamptz not null default now()
);

comment on table public.profiles is
'One row per invited dashboard user. Created automatically when an invite is sent.';

create table public.area_permissions (
    user_id uuid not null references public.profiles (id) on delete cascade,
    area public.area not null,
    level public.access_level not null,  -- noqa: RF04
    primary key (user_id, area),
    constraint upload_only_for_photos check (level != 'upload' or area = 'photos')
);

comment on table public.area_permissions is
'Per-area access for non-admin users. No row means no access to that area.';

-- Helper functions ----------------------------------------------------------

create function public.is_admin() returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles as p where p.id = (select auth.uid())),
    false
  )
$$;

-- view is satisfied by view or edit; edit by edit; upload (photos only) by upload or edit.
create function public.has_access(
    p_area public.area, p_level public.access_level
) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1
    from public.area_permissions as ap
    where ap.user_id = (select auth.uid())
      and ap.area = p_area
      and case p_level
        when 'view' then ap.level in ('view', 'edit')
        when 'edit' then ap.level = 'edit'
        when 'upload' then p_area = 'photos' and ap.level in ('upload', 'edit')
      end
  )
$$;

-- Lets the scheduled keep-alive ping touch the database so the free project never pauses.
create function public.keepalive() returns boolean
language sql stable
set search_path = ''
as $$
  select true
$$;

-- Triggers ------------------------------------------------------------------

create function public.handle_new_auth_user() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create function public.handle_auth_user_email_change() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
after update of email on auth.users
for each row execute function public.handle_auth_user_email_change();

-- Refuses to demote or delete the last admin, so the dashboard can never be locked.
create function public.ensure_an_admin_remains() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.is_admin and (tg_op = 'DELETE' or not new.is_admin) then
    -- Serialize concurrent demotions so two admins cannot remove each other at once.
    perform 1 from public.profiles as p where p.is_admin for update;
    if not exists (
      select 1 from public.profiles as p where p.is_admin and p.id != old.id
    ) then
      raise exception 'At least one admin is required' using errcode = 'P0001';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger ensure_an_admin_remains
before update of is_admin or delete on public.profiles
for each row execute function public.ensure_an_admin_remains();

-- Row-level security --------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.area_permissions enable row level security;

create policy profiles_select_self_or_admin on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

create policy profiles_update_admin on public.profiles
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy area_permissions_select_self_or_admin on public.area_permissions
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy area_permissions_insert_admin on public.area_permissions
for insert to authenticated
with check ((select public.is_admin()));

create policy area_permissions_update_admin on public.area_permissions
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy area_permissions_delete_admin on public.area_permissions
for delete to authenticated
using ((select public.is_admin()));

-- Privileges ----------------------------------------------------------------
-- Explicit, so behavior does not depend on platform default privileges.

revoke all on public.profiles, public.area_permissions from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, is_admin) on public.profiles to authenticated;
grant select, insert, update, delete on public.area_permissions to authenticated;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.has_access(public.area, public.access_level) from public, anon;
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;
revoke execute on function public.handle_auth_user_email_change() from public, anon, authenticated;
revoke execute on function public.ensure_an_admin_remains() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.has_access(public.area, public.access_level) to authenticated;
grant execute on function public.keepalive() to anon, authenticated;
