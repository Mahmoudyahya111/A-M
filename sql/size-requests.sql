-- Size requests and their sheets (17 Dec 2026)
--
-- Why this exists: a size request now has to be kept. It arrives from the size guide, waits in the
-- admin's Size tab, he pastes the measurements an AI returned, the sheet is built, and he sends it.
-- So the request, the measurements he pasted and the sheet's own record live here.
--
-- What is stored, and nothing else: the figures the visitor typed (height, weight, body fat,
-- skeletal muscle, the InBody date), the size the page suggested, the address they gave so we can
-- answer, the language they used, the ten measurements once they are pasted, and what was generated
-- and sent (which sheet, to which address, when).
--
-- Who can read it: the owner, and any account the owner grants the Size tab to (size_tab_access).
-- Nobody else: anon has nothing, and a normal signed-in customer sees no rows.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- Undo, in this order:
--   drop function if exists public.size_tab_grant(text);
--   drop function if exists public.size_tab_revoke(text);
--   drop table if exists public.size_tab_access;
--   drop function if exists public.size_tab_allowed();
--   drop table if exists public.pattern_measures;

create table if not exists public.pattern_measures (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  lang text,
  height numeric,
  weight numeric,
  fat_pct numeric,
  smm numeric,
  inbody_date date,
  suggested_size text,
  by_h text,
  by_w text,
  body_chest numeric,
  measures jsonb,
  size text,
  pdf jsonb,
  status text not null default 'new',
  sent_at timestamptz,
  sent_to text
);
create index if not exists pattern_measures_created_idx on public.pattern_measures (created_at desc);

alter table public.pattern_measures enable row level security;
revoke all on public.pattern_measures from anon;
grant select, update on public.pattern_measures to authenticated;

-- The Size tab can be given to an account of its own, without handing over the rest of the admin.
create table if not exists public.size_tab_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table public.size_tab_access enable row level security;
revoke all on public.size_tab_access from anon, authenticated;

create or replace function public.size_tab_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.size_tab_access where user_id = auth.uid())
$$;
revoke all on function public.size_tab_allowed() from public;
grant execute on function public.size_tab_allowed() to authenticated;

drop policy if exists pm_read on public.pattern_measures;
create policy pm_read on public.pattern_measures for select to authenticated
  using (public.is_owner() or public.size_tab_allowed());

drop policy if exists pm_update on public.pattern_measures;
create policy pm_update on public.pattern_measures for update to authenticated
  using (public.is_owner() or public.size_tab_allowed())
  with check (public.is_owner() or public.size_tab_allowed());
-- No insert policy: rows are written only by the size-request function, which runs as the service role.

-- Granting and revoking the tab, owner only.
create or replace function public.size_tab_grant(p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  insert into public.size_tab_access(user_id) values (uid) on conflict (user_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.size_tab_grant(text) from public;
grant execute on function public.size_tab_grant(text) to authenticated;

create or replace function public.size_tab_revoke(p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is not null then delete from public.size_tab_access where user_id = uid; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.size_tab_revoke(text) from public;
grant execute on function public.size_tab_revoke(text) to authenticated;
