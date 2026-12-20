-- TELEGANT - two-factor sign-in, server side. 20 Dec 2026
--
-- The owner asked for a per-account switch: an admin or staff sign-in can be made to require a
-- 6-digit code from an authenticator app after the password. Customer accounts are not touched.
--
-- The code itself is Supabase Auth's own TOTP factor (Auth > Providers > MFA is already on).
-- This file adds what makes the switch mean something on the server, not just on the page:
--
--   1. profiles.mfa_required - the switch, off by default, one row per account.
--   2. public.mfa_ok() - the single question every rule below asks: "may this caller use the data?"
--      It is yes when the account has no switch on, or when this session is at the second level
--      (the app code was accepted). A session that only has the password is level one.
--   3. A RESTRICTIVE row-level rule on every table in public: it is ANDed with the existing rules
--      instead of replacing them, so every table keeps exactly the access it had, minus level-one
--      sessions of accounts whose switch is on. profiles keeps one exception: a person can always
--      read their own row, which is what the sign-in page needs to show the setup screen.
--   4. A guard line at the top of every staff/admin database function. Functions run with the
--      owner's rights, so row-level rules do not reach inside them; without this, a stolen password
--      could still call staff_orders() or confirm_payment() from a script.
--   5. public.owner_reset_mfa() - the "lost phone" reset: removes the account's authenticator,
--      signs them out everywhere, leaves the switch on so they set up the new phone next time.
--
-- Run once in Supabase > SQL Editor, or through the Management API. Safe to re-run.
-- The function bodies as they were before this file: backups/functions-before-mfa.sql

-- 1) the switch -------------------------------------------------------------------------------
alter table public.profiles add column if not exists mfa_required boolean not null default false;
comment on column public.profiles.mfa_required is 'Two-factor sign-in is required for this admin/staff account. Off by default. Set from Admin > Users.';

-- 2) may this caller use the data? ------------------------------------------------------------
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'aal','aal1') = 'aal2'
      or not exists (select 1 from public.profiles p
                      where p.id = auth.uid() and p.mfa_required and p.role <> 'customer')
$$;
comment on function public.mfa_ok() is 'True when the caller may use the data: the account has no two-factor switch on, or this session already passed the app code.';
revoke execute on function public.mfa_ok() from anon, public;
grant execute on function public.mfa_ok() to authenticated;

-- 3) one restrictive rule per table -----------------------------------------------------------
do $$
declare r record;
begin
  for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
            where n.nspname='public' and c.relkind='r' and c.relrowsecurity and c.relname <> 'profiles'
  loop
    execute format('drop policy if exists mfa_gate on public.%I', r.relname);
    execute format('create policy mfa_gate on public.%I as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok())', r.relname);
  end loop;
end $$;

-- profiles: read your own row always (the sign-in page needs it), everything else needs the code
drop policy if exists mfa_gate_sel on public.profiles;
drop policy if exists mfa_gate_ins on public.profiles;
drop policy if exists mfa_gate_upd on public.profiles;
drop policy if exists mfa_gate_del on public.profiles;
create policy mfa_gate_sel on public.profiles as restrictive for select to authenticated using (id = auth.uid() or public.mfa_ok());
create policy mfa_gate_ins on public.profiles as restrictive for insert to authenticated with check (public.mfa_ok());
create policy mfa_gate_upd on public.profiles as restrictive for update to authenticated using (public.mfa_ok()) with check (public.mfa_ok());
create policy mfa_gate_del on public.profiles as restrictive for delete to authenticated using (public.mfa_ok());

-- 4) the lost-phone reset ----------------------------------------------------------------------
create or replace function public.owner_reset_mfa(p_user uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_owner() then raise exception 'Only the owner can reset two-factor'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'customer') then
    raise exception 'Customer accounts do not use two-factor';
  end if;
  delete from auth.mfa_factors where user_id = p_user;
  get diagnostics n = row_count;
  delete from auth.sessions where user_id = p_user;
  return n;
end $$;
comment on function public.owner_reset_mfa(uuid) is 'Owner only: removes an account''s authenticator factors and signs it out everywhere. The mfa_required switch is left on, so the person sets up a new phone at the next sign-in.';
revoke execute on function public.owner_reset_mfa(uuid) from anon, public;
grant execute on function public.owner_reset_mfa(uuid) to authenticated;

-- 5) the guard at the top of every staff/admin function ----------------------------------------
-- Functions run with the owner's rights, so row-level rules do not reach inside them. Each body
-- below gets one line after its opening BEGIN: if the caller's account has two-factor on and this
-- session has not passed the code, the call raises instead of running.
-- Left alone: the helper functions the row-level rules themselves call (my_role, is_owner,
-- admin_tab_allowed ...), the storefront and customer functions (place_order, track_order, chat
-- for visitors, track_ping ...), and the table triggers (handle_new_user, orders_stamp ...).
do $$
declare
  r record; def text; tag text; m text[]; p1 int; k int; newdef text;
  guard text := 'if not public.mfa_ok() then raise exception ''Two-factor sign-in required'' using errcode = ''28000''; end if; ';
  keep text[] := array['my_role','is_owner','is_staff','admin_tab_allowed','admin_tab_edit','admin_tab_keys',
    'size_tab_allowed','norm_email','norm_phone','handle_new_user','orders_stamp','orders_block_check',
    'public_write_guard','page_events_classify','product_sizes_rollup','place_order','track_order',
    'check_discount','instapay_fee','chat_open_state','chat_start','chat_send','chat_survey','chat_rate',
    'chat_alert_gate','track_ping','delivery_counts','count_sizing','claim_my_orders','blocked_contacts_norm',
    'agent_name'];
  n int := 0;
begin
  create temp table _mfa_before(oid oid primary key, proname text, def text, src text) on commit drop;
  for r in select p.oid, p.proname, pg_get_functiondef(p.oid) as def, p.prosrc as src
             from pg_proc p join pg_namespace n2 on n2.oid=p.pronamespace join pg_language l on l.oid=p.prolang
            where n2.nspname='public' and p.prosecdef and l.lanname='plpgsql'
              and not (p.proname = any(keep)) and p.prosrc not ilike '%mfa_ok()%'
  loop
    insert into _mfa_before values (r.oid, r.proname, r.def, r.src);
    def := r.def;
    m := regexp_match(def, '\$([A-Za-z_0-9]*)\$');
    tag := '$' || coalesce(m[1],'') || '$';
    p1 := position(tag in def);
    if p1 = 0 then raise exception 'no body marker in %', r.proname; end if;
    k := position('begin' in lower(substr(def, p1+length(tag))));
    if k = 0 then raise exception 'no begin in %', r.proname; end if;
    newdef := substr(def, 1, p1+length(tag)+k-2) || 'begin ' || guard
              || substr(def, p1+length(tag)+k+4);
    execute newdef;
    n := n + 1;
  end loop;
  -- every body must now carry exactly one guard, and be otherwise the same text
  for r in select b.proname, b.src, p.prosrc as now_src from _mfa_before b join pg_proc p on p.oid=b.oid loop
    if (length(r.now_src) - length(replace(r.now_src, 'mfa_ok()', ''))) / 8 <> 1 then
      raise exception 'guard missing or doubled in %', r.proname;
    end if;
    if regexp_replace(replace(r.now_src, guard, ''), '\s+', ' ', 'g') <> regexp_replace(r.src, '\s+', ' ', 'g') then
      raise exception 'body changed beyond the guard in %', r.proname;
    end if;
  end loop;
  raise notice 'two-factor guard added to % functions', n;
end $$;

-- UNDO (puts the project back exactly as it was before this file):
--   do $$ declare r record; begin
--     for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
--               where n.nspname='public' and c.relkind='r'
--     loop execute format('drop policy if exists mfa_gate on public.%I', r.relname); end loop; end $$;
--   drop policy if exists mfa_gate_sel on public.profiles;
--   drop policy if exists mfa_gate_ins on public.profiles;
--   drop policy if exists mfa_gate_upd on public.profiles;
--   drop policy if exists mfa_gate_del on public.profiles;
--   drop function if exists public.owner_reset_mfa(uuid);
--   alter table public.profiles drop column if exists mfa_required;
--   drop function if exists public.mfa_ok();
--   -- and the function bodies: run backups/functions-before-mfa.sql
