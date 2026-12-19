-- Admin tab access, per person (19 Dec 2026)
--
-- Why this exists: he wants to give one person the run of one admin tab when he needs it,
-- for example an agent who helps customers with sizes, and take it away again the same day.
-- The Size tab already had this (size_tab_grant / size_tab_revoke). This file makes that the
-- general mechanism for every admin tab, and puts the check on the server, per tab, so a hidden
-- tab is never the permission: every table and every function a tab uses asks
-- admin_tab_allowed('<Tab>') itself.
--
-- How it behaves:
--   * An owner always has every tab and can always grant and revoke. is_owner() is the base case,
--     so there is no way to lock the owner out of his own admin through this table.
--   * A grant is one row: who, which tab, when, and who gave it. A revoke deletes that row and
--     writes a line in admin_tab_log, so both directions are recorded with who and when.
--   * Revoking takes effect on the next request the account makes, because every check reads the
--     table. There is no cached session to wait out.
--   * Granting one tab gives nothing else: each table and function is gated on the tab that owns
--     it. Three tabs read the orders table (Orders, Accounting, ERP) because those tabs display
--     orders; Staff speed, Pattern maker, Discounts and Customers get narrow readers instead.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- Undo, in this order (this restores the previous behaviour exactly):
--   drop function if exists public.admin_tab_revoke_all(text);
--   drop function if exists public.admin_orders_for(text);
--   drop function if exists public.admin_order_events_for(text);
--   drop function if exists public.admin_tab_grants();
--   drop function if exists public.admin_user_tabs(uuid);
--   drop function if exists public.admin_my_tabs();
--   drop function if exists public.admin_tab_revoke(text, text[]);
--   drop function if exists public.admin_tab_grant(text, text[]);
--   drop function if exists public.admin_tab_allowed(text);
--   drop table if exists public.admin_tab_log;
--   drop table if exists public.admin_tab_access;
--   then re-run sql/size-requests.sql and the function bodies from git commit before this one.
--   (The RLS policies this file rewrites are listed in CHANGES.md with their previous USING clauses.)

-- ---------------------------------------------------------------------------------------------
-- 1. Who has which tab
-- ---------------------------------------------------------------------------------------------
create table if not exists public.admin_tab_access (
  user_id uuid not null references auth.users(id) on delete cascade,
  tab text not null,
  granted_at timestamptz not null default now(),
  granted_by uuid,
  granted_by_email text,
  primary key (user_id, tab)
);
-- A grant carries its level: 'edit' (what a page grant did before) or 'view' (see the page, change nothing).
alter table public.admin_tab_access add column if not exists level text not null default 'edit';
alter table public.admin_tab_access drop constraint if exists admin_tab_access_level_chk;
alter table public.admin_tab_access add constraint admin_tab_access_level_chk check (level in ('edit','view'));
alter table public.admin_tab_access enable row level security;
revoke all on public.admin_tab_access from anon, authenticated;

-- Every grant and every revoke, kept forever, with who did it and when.
create table if not exists public.admin_tab_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  action text not null check (action in ('grant','revoke')),
  tab text not null,
  target_user uuid,
  target_email text,
  actor uuid,
  actor_email text
);
create index if not exists admin_tab_log_at_idx on public.admin_tab_log (at desc);
alter table public.admin_tab_log enable row level security;
revoke all on public.admin_tab_log from anon, authenticated;
grant select on public.admin_tab_log to authenticated;
drop policy if exists admin_tab_log_read on public.admin_tab_log;
create policy admin_tab_log_read on public.admin_tab_log for select
  using ((select public.is_owner()));

-- The tabs that can be given. These are the admin's own tab names, so the screen and the
-- server cannot drift apart.
create or replace function public.admin_tab_keys() returns text[]
language sql immutable as $$
  select array['Size','Analytics','Staff speed','Orders','Discounts','Users','Products',
               'Accounting','ERP','Categories','Pages','Chat','Service KPIs','Agents',
               'Pattern maker','Marketing','Settings','Customers','Reviews',
               'Fabrics','Cost and price','Factory and receiving','Documents']
$$;
revoke all on function public.admin_tab_keys() from public;
grant execute on function public.admin_tab_keys() to authenticated;

-- The one check every table and function uses. An owner is always allowed.
create or replace function public.admin_tab_allowed(p_tab text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.is_owner() then true
    when p_tab is null or p_tab = '' then false
    else exists (select 1 from public.admin_tab_access a where a.user_id = auth.uid() and a.tab = p_tab)
      -- the Size tab's own table from before this file existed; kept so old grants keep working
      or (p_tab = 'Size' and exists (select 1 from public.size_tab_access s where s.user_id = auth.uid()))
  end
$$;
revoke all on function public.admin_tab_allowed(text) from public;
grant execute on function public.admin_tab_allowed(text) to authenticated;

-- The same question, but for changing something: a view-only grant answers no here. Every policy that
-- lets a page write, and every function that moves data, asks this one instead of the one above.
create or replace function public.admin_tab_edit(p_tab text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.is_owner() then true
    when p_tab is null or p_tab = '' then false
    else exists (select 1 from public.admin_tab_access a
                  where a.user_id = auth.uid() and a.tab = p_tab and a.level = 'edit')
      or (p_tab = 'Size' and exists (select 1 from public.size_tab_access s where s.user_id = auth.uid())
          and exists (select 1 from public.admin_tab_access a
                       where a.user_id = auth.uid() and a.tab = 'Size' and a.level = 'edit'))
  end
$$;
revoke all on function public.admin_tab_edit(text) from public;
grant execute on function public.admin_tab_edit(text) to authenticated;

-- What the signed-in account holds, page and level, for the page to draw itself honestly.
create or replace function public.admin_my_levels() returns jsonb
language sql stable security definer set search_path = public as $$
  select case
    when public.is_owner() then (select jsonb_object_agg(t, 'edit') from unnest(public.admin_tab_keys()) t)
    else coalesce((select jsonb_object_agg(a.tab, a.level) from public.admin_tab_access a where a.user_id = auth.uid()), '{}'::jsonb)
  end
$$;
revoke all on function public.admin_my_levels() from public;
grant execute on function public.admin_my_levels() to authenticated;

-- What the signed-in account may open: every tab for an owner, their grants for anyone else.
create or replace function public.admin_my_tabs() returns text[]
language sql stable security definer set search_path = public as $$
  select case
    when public.is_owner() then public.admin_tab_keys()
    else coalesce((select array_agg(a.tab) from public.admin_tab_access a where a.user_id = auth.uid()), '{}'::text[])
  end
$$;
revoke all on function public.admin_my_tabs() from public;
grant execute on function public.admin_my_tabs() to authenticated;

-- Which tabs one account holds (owner only; used by the access panel).
create or replace function public.admin_user_tabs(p_user uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select case when public.is_owner()
    then coalesce((select array_agg(a.tab order by a.tab) from public.admin_tab_access a where a.user_id = p_user), '{}'::text[])
    else '{}'::text[] end
$$;
revoke all on function public.admin_user_tabs(uuid) from public;
grant execute on function public.admin_user_tabs(uuid) to authenticated;

-- Give tabs to one account. Owner only. Records who gave what, and when.
drop function if exists public.admin_tab_grant(text, text[]);
create or replace function public.admin_tab_grant(p_email text, p_tabs text[], p_level text default 'edit') returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid; t text; me uuid := auth.uid(); me_email text; added text[] := '{}';
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  if p_tabs is null or array_length(p_tabs, 1) is null then raise exception 'Choose at least one tab'; end if;
  if p_level not in ('edit','view') then raise exception 'Choose view only or edit'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  foreach t in array p_tabs loop
    if not (t = any(public.admin_tab_keys())) then raise exception 'Unknown tab: %', t; end if;
    insert into public.admin_tab_access(user_id, tab, granted_by, granted_by_email, level)
      values (uid, t, me, me_email, p_level) on conflict (user_id, tab) do nothing;
    if found then
      insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
        values ('grant', t, uid, lower(btrim(p_email)), me, me_email);
      added := added || t;
    end if;
    -- keep the Size tab's original table in step, so nothing that reads it goes quiet
    if t = 'Size' then insert into public.size_tab_access(user_id) values (uid) on conflict do nothing; end if;
  end loop;
  return jsonb_build_object('ok', true, 'added', to_jsonb(added), 'tabs', to_jsonb(public.admin_user_tabs(uid)),
                            'levels', public.admin_user_levels(uid));
end $$;
revoke all on function public.admin_tab_grant(text, text[], text) from public;
grant execute on function public.admin_tab_grant(text, text[], text) to authenticated;

-- Take tabs away from one account. Owner only. Also recorded.
create or replace function public.admin_tab_revoke(p_email text, p_tabs text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid; t text; me uuid := auth.uid(); me_email text; gone text[] := '{}';
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  if p_tabs is null or array_length(p_tabs, 1) is null then raise exception 'Choose at least one tab'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  foreach t in array p_tabs loop
    delete from public.admin_tab_access where user_id = uid and tab = t;
    if found then
      insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
        values ('revoke', t, uid, lower(btrim(p_email)), me, me_email);
      gone := gone || t;
    end if;
    if t = 'Size' then delete from public.size_tab_access where user_id = uid; end if;
  end loop;
  return jsonb_build_object('ok', true, 'removed', to_jsonb(gone), 'tabs', to_jsonb(public.admin_user_tabs(uid)));
end $$;
revoke all on function public.admin_tab_revoke(text, text[]) from public;
grant execute on function public.admin_tab_revoke(text, text[]) to authenticated;

-- Change the level of a page someone already has, without taking it away. Owner only, recorded.
create or replace function public.admin_tab_set_level(p_email text, p_tab text, p_level text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid; me uuid := auth.uid(); me_email text;
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  if p_level not in ('edit','view') then raise exception 'Choose view only or edit'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  update public.admin_tab_access set level = p_level where user_id = uid and tab = p_tab;
  if found then
    insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
      values ('grant', p_tab, uid, lower(btrim(p_email)), me, me_email);
  end if;
  return jsonb_build_object('ok', true, 'levels', public.admin_user_levels(uid));
end $$;
revoke all on function public.admin_tab_set_level(text, text, text) from public;
grant execute on function public.admin_tab_set_level(text, text, text) to authenticated;

-- One account's page -> level map (owner only).
create or replace function public.admin_user_levels(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_owner()
    then coalesce((select jsonb_object_agg(a.tab, a.level) from public.admin_tab_access a where a.user_id = p_user), '{}'::jsonb)
    else '{}'::jsonb end
$$;
revoke all on function public.admin_user_levels(uuid) from public;
grant execute on function public.admin_user_levels(uuid) to authenticated;

-- Everyone who holds at least one tab, for the access panel. Owner only.
create or replace function public.admin_tab_grants() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_owner() then coalesce(jsonb_agg(x order by x->>'email'), '[]'::jsonb) else '[]'::jsonb end
  from (
    select jsonb_build_object('email', p.email, 'role', p.role,
             'tabs', jsonb_agg(a.tab order by a.tab),
             'levels', jsonb_object_agg(a.tab, a.level),
             'since', min(a.granted_at),
             'by', max(a.granted_by_email)) as x
    from public.admin_tab_access a join public.profiles p on p.id = a.user_id
    group by p.id, p.email, p.role
  ) s
$$;
revoke all on function public.admin_tab_grants() from public;
grant execute on function public.admin_tab_grants() to authenticated;

-- Carry the Size grants that already exist into the general table. Nothing is lost if it runs twice.
insert into public.admin_tab_access(user_id, tab, granted_by_email)
  select s.user_id, 'Size', '(before tab access)'
  from public.size_tab_access s
  on conflict (user_id, tab) do nothing;

-- The Size tab's original entry points now run through the general ones, so old calls keep working
-- and there is only ever one table to look at.
create or replace function public.size_tab_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select public.admin_tab_allowed('Size')
$$;
revoke all on function public.size_tab_allowed() from public;
grant execute on function public.size_tab_allowed() to authenticated;

create or replace function public.size_tab_grant(p_email text) returns jsonb
language sql security definer set search_path = public as $$
  select public.admin_tab_grant(p_email, array['Size'])
$$;
revoke all on function public.size_tab_grant(text) from public;
grant execute on function public.size_tab_grant(text) to authenticated;

create or replace function public.size_tab_revoke(p_email text) returns jsonb
language sql security definer set search_path = public as $$
  select public.admin_tab_revoke(p_email, array['Size'])
$$;
revoke all on function public.size_tab_revoke(text) from public;
grant execute on function public.size_tab_revoke(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Every table a tab uses asks that tab's own question. A hidden tab is not the permission.
--    Public reads (the shop, the size guide, published pages) are untouched.
-- ---------------------------------------------------------------------------------------------

-- Analytics
drop policy if exists "owner reads" on public.page_events;
create policy "owner reads" on public.page_events for select
  using ((select public.admin_tab_allowed('Analytics')));

-- Agents
drop policy if exists "owner reads logins" on public.agent_logins;
create policy "owner reads logins" on public.agent_logins for select
  using ((select public.admin_tab_allowed('Agents')));
drop policy if exists "owner reads presence log" on public.presence_log;
create policy "owner reads presence log" on public.presence_log for select
  using ((select public.admin_tab_allowed('Agents')));
drop policy if exists "staff read presence" on public.agent_presence;
create policy "staff read presence" on public.agent_presence for select
  using (public.is_staff() or (select public.admin_tab_allowed('Chat')));

-- Customers
drop policy if exists "blocked_owner" on public.blocked_contacts;
create policy "blocked_owner" on public.blocked_contacts for all
  using ((select public.admin_tab_edit('Customers')))
  with check ((select public.admin_tab_edit('Customers')));

-- Categories (the Categories tab also puts products into a category, so it may write products)
drop policy if exists "owner writes categories" on public.categories;
create policy "owner writes categories" on public.categories for all
  using ((select public.admin_tab_edit('Categories')))
  with check ((select public.admin_tab_edit('Categories')));

-- Chat
drop policy if exists "chat_alert_cfg_owner" on public.chat_alert_cfg;
create policy "chat_alert_cfg_owner" on public.chat_alert_cfg for all
  using ((select public.admin_tab_edit('Chat')) or (select public.admin_tab_edit('Settings')))
  with check ((select public.admin_tab_edit('Chat')) or (select public.admin_tab_edit('Settings')));
drop policy if exists "read messages" on public.chat_messages;
create policy "read messages" on public.chat_messages for select
  using (public.is_staff() or (select public.admin_tab_allowed('Chat'))
    or (exists (select 1 from public.chats c where c.id = chat_messages.chat_id and c.user_id = auth.uid())));
drop policy if exists "read chats" on public.chats;
create policy "read chats" on public.chats for select
  using ((user_id = auth.uid()) or public.is_staff() or (select public.admin_tab_allowed('Chat')));

-- Discounts
drop policy if exists "owner manages discount codes" on public.discount_codes;
create policy "owner manages discount codes" on public.discount_codes for all
  using ((select public.admin_tab_edit('Discounts')))
  with check ((select public.admin_tab_edit('Discounts')));

-- Accounting and ERP both run on the ledger
drop policy if exists "owner only ledger" on public.ledger;
create policy "owner only ledger" on public.ledger for all
  using ((select public.admin_tab_edit('Accounting')) or (select public.admin_tab_edit('ERP')))
  with check ((select public.admin_tab_edit('Accounting')) or (select public.admin_tab_edit('ERP')));

-- Marketing
drop policy if exists "owner manages marketing" on public.marketing_items;
create policy "owner manages marketing" on public.marketing_items for all
  using ((select public.admin_tab_edit('Marketing')))
  with check ((select public.admin_tab_edit('Marketing')));

-- Orders. Three tabs read orders because those three tabs show orders: Orders, Accounting
-- (sales, statement, the Excel export) and ERP (order flow, overdue orders, revenue).
drop policy if exists "owner or own" on public.orders;
create policy "owner or own" on public.orders for select
  using ((select public.admin_tab_allowed('Orders')) or (select public.admin_tab_allowed('Accounting'))
    or (select public.admin_tab_allowed('ERP')) or (user_id = auth.uid()));
drop policy if exists "owner updates" on public.orders;
create policy "owner updates" on public.orders for update
  using ((select public.admin_tab_edit('Orders')));
drop policy if exists "owner or customer reads events" on public.order_events;
create policy "owner or customer reads events" on public.order_events for select
  using ((select public.admin_tab_allowed('Orders'))
    or (exists (select 1 from public.orders o where o.id = order_events.order_id and o.user_id = auth.uid())));
drop policy if exists "owner or customer reads code" on public.order_secrets;
create policy "owner or customer reads code" on public.order_secrets for select
  using ((select public.admin_tab_allowed('Orders'))
    or (exists (select 1 from public.orders o where o.id = order_secrets.order_id and o.user_id = auth.uid())));
drop policy if exists "owner reads deletions" on public.order_deletions;
create policy "owner reads deletions" on public.order_deletions for select
  using ((select public.admin_tab_allowed('Orders')));
drop policy if exists "owner logs order emails" on public.order_emails;
create policy "owner logs order emails" on public.order_emails for insert
  with check ((select public.admin_tab_edit('Orders')));
drop policy if exists "owner reads order emails" on public.order_emails;
create policy "owner reads order emails" on public.order_emails for select
  using ((select public.admin_tab_allowed('Orders')));

-- Settings (and the two settings the Orders and ERP tabs own themselves)
drop policy if exists "owner writes settings" on public.site_settings;
create policy "owner writes settings" on public.site_settings for all
  using ((select public.admin_tab_edit('Settings'))
    or (key = 'instapay' and (select public.admin_tab_edit('Orders')))
    or (key = 'erp_costs' and (select public.admin_tab_edit('ERP')))
    or (key = 'cost_sheet' and (select public.admin_tab_edit('Cost and price')))
    or (key = 'factory_book' and (select public.admin_tab_edit('Factory and receiving')))
    or (key = any (array['chat_enabled','chat_schedule']) and (select public.admin_tab_edit('Chat'))))
  with check ((select public.admin_tab_edit('Settings'))
    or (key = 'instapay' and (select public.admin_tab_edit('Orders')))
    or (key = 'erp_costs' and (select public.admin_tab_edit('ERP')))
    or (key = 'cost_sheet' and (select public.admin_tab_edit('Cost and price')))
    or (key = 'factory_book' and (select public.admin_tab_edit('Factory and receiving')))
    or (key = any (array['chat_enabled','chat_schedule']) and (select public.admin_tab_edit('Chat'))));
drop policy if exists "anyone reads public settings" on public.site_settings;
create policy "anyone reads public settings" on public.site_settings for select
  using (key = any (array['pixel','instapay','chat_enabled','chat_schedule'])
    or (select public.admin_tab_allowed('Settings'))
    or (key = 'instapay' and (select public.admin_tab_allowed('Orders')))
    or (key = 'erp_costs' and (select public.admin_tab_allowed('ERP')))
    or (key = 'cost_sheet' and (select public.admin_tab_allowed('Cost and price')))
    or (key = 'factory_book' and (select public.admin_tab_allowed('Factory and receiving'))));
drop policy if exists "order_mail_cfg_owner" on public.order_mail_cfg;
create policy "order_mail_cfg_owner" on public.order_mail_cfg for all
  using ((select public.admin_tab_edit('Settings')))
  with check ((select public.admin_tab_edit('Settings')));

-- Pages
drop policy if exists "owner writes pages" on public.pages;
create policy "owner writes pages" on public.pages for all
  using ((select public.admin_tab_edit('Pages')))
  with check ((select public.admin_tab_edit('Pages')));
drop policy if exists "public reads pages" on public.pages;
create policy "public reads pages" on public.pages for select
  using (published or (select public.admin_tab_allowed('Pages')));
drop policy if exists "owner manages pages_trash" on public.pages_trash;
create policy "owner manages pages_trash" on public.pages_trash for all
  using ((select public.admin_tab_edit('Pages')))
  with check ((select public.admin_tab_edit('Pages')));
drop policy if exists "owner writes site_pages" on public.site_pages;
create policy "owner writes site_pages" on public.site_pages for all
  using ((select public.admin_tab_edit('Pages')))
  with check ((select public.admin_tab_edit('Pages')));

-- Size
drop policy if exists "pm_read" on public.pattern_measures;
create policy "pm_read" on public.pattern_measures for select
  using ((select public.admin_tab_allowed('Size')));
drop policy if exists "pm_update" on public.pattern_measures;
create policy "pm_update" on public.pattern_measures for update
  using ((select public.admin_tab_edit('Size')))
  with check ((select public.admin_tab_edit('Size')));

-- Products (the Categories tab may put a product in a category)
drop policy if exists "owner writes" on public.products;
create policy "owner writes" on public.products for all
  using ((select public.admin_tab_edit('Products')) or (select public.admin_tab_edit('Categories')))
  with check ((select public.admin_tab_edit('Products')) or (select public.admin_tab_edit('Categories')));

-- Users
-- The Users tab is read-only for a grant holder: changing a role would let them make themselves
-- an owner, so profiles stay owner-write. The panel says so next to the list.
drop policy if exists "owner deletes" on public.profiles;
create policy "owner deletes" on public.profiles for delete
  using ((select public.is_owner()));
drop policy if exists "owner updates" on public.profiles;
create policy "owner updates" on public.profiles for update
  using ((select public.is_owner()));
drop policy if exists "read own or owner" on public.profiles;
create policy "read own or owner" on public.profiles for select
  using ((id = auth.uid()) or (select public.admin_tab_allowed('Users')));

-- Reviews
drop policy if exists "owner manages" on public.reviews;
create policy "owner manages" on public.reviews for all
  using ((select public.admin_tab_edit('Reviews')))
  with check ((select public.admin_tab_edit('Reviews')));
drop policy if exists "public sees visible" on public.reviews;
create policy "public sees visible" on public.reviews for select
  using (visible or (select public.admin_tab_allowed('Reviews')));

-- The InstaPay transfer screenshots (private bucket) belong to the Orders tab.
drop policy if exists "owner reads proofs" on storage.objects;
create policy "owner reads proofs" on storage.objects for select
  using ((bucket_id = 'payment-proofs'::text) and (select public.admin_tab_allowed('Orders')));
drop policy if exists "owner deletes proofs" on storage.objects;
create policy "owner deletes proofs" on storage.objects for delete
  using ((bucket_id = 'payment-proofs'::text) and (select public.admin_tab_edit('Orders')));

-- Product pictures belong to the Products tab.
drop policy if exists "owner uploads product images" on storage.objects;
create policy "owner uploads product images" on storage.objects for insert
  with check ((bucket_id = 'product-images'::text) and (select public.admin_tab_edit('Products')));
drop policy if exists "owner updates product images" on storage.objects;
create policy "owner updates product images" on storage.objects for update
  using ((bucket_id = 'product-images'::text) and (select public.admin_tab_edit('Products')));
drop policy if exists "owner deletes product images" on storage.objects;
create policy "owner deletes product images" on storage.objects for delete
  using ((bucket_id = 'product-images'::text) and (select public.admin_tab_edit('Products')));

-- ---------------------------------------------------------------------------------------------
-- 3. Every function a tab uses asks that tab's own question too. The owner is always allowed;
--    a tab holder is allowed exactly their tab. Nothing else about these functions changed.
-- ---------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.live_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb;
begin
  if not coalesce(public.admin_tab_allowed('Analytics'),false) then raise exception 'Only an owner, or someone given edit on the Analytics tab, can see this'; end if;
  with l as (select * from live_presence where last_seen > now() - interval '90 seconds')
  select jsonb_build_object('now',(select count(*) from l),
    'ads',(select count(*) from l where channel in ('meta_paid','meta_click')),
    'paid',(select count(*) from l where channel='meta_paid'),
    'organic',(select count(*) from l where channel not in ('meta_paid','meta_click')),
    'pages',(select coalesce(jsonb_agg(x order by (x->>'visitors')::int desc),'[]') from (select jsonb_build_object('path',path,'visitors',count(*),'ads',count(*) filter (where channel in ('meta_paid','meta_click'))) x from l group by path) q),
    'campaigns',(select coalesce(jsonb_agg(x),'[]') from (select jsonb_build_object('campaign',coalesce(utm_campaign,'(no campaign tag)'),'platform',platform,'visitors',count(*)) x from l where channel in ('meta_paid','meta_click') group by utm_campaign,platform) q)
  ) into r; return r;
end $function$;
CREATE OR REPLACE FUNCTION public.meta_ads_summary(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare since timestamptz := now() - make_interval(days => least(greatest(p_days,1),365)); r jsonb;
begin
  if not coalesce(public.admin_tab_allowed('Analytics'),false) then raise exception 'Only an owner, or someone given edit on the Analytics tab, can see this'; end if;
  with v as (select * from page_events where event_type='view' and created_at >= since and channel is not null)
  select jsonb_build_object(
    'tracked_views',(select count(*) from v),
    'inapp_views',(select count(*) from v where inapp),
    'channels',(select coalesce(jsonb_agg(x order by (x->>'views')::int desc),'[]') from (select jsonb_build_object('ch',channel,'views',count(*),'visitors',count(distinct visitor_id)) x from v group by channel) q),
    'by_page',(select coalesce(jsonb_agg(x order by (x->>'paid_views')::int desc,(x->>'click_views')::int desc),'[]') from (select jsonb_build_object('page',page,'paid_visitors',count(distinct visitor_id) filter (where channel='meta_paid'),'paid_views',count(*) filter (where channel='meta_paid'),'click_visitors',count(distinct visitor_id) filter (where channel='meta_click'),'click_views',count(*) filter (where channel='meta_click'),'organic_visitors',count(distinct visitor_id) filter (where channel='meta_organic')) x from v where channel like 'meta_%' group by page) q),
    'campaigns',(select coalesce(jsonb_agg(x order by (x->>'views')::int desc),'[]') from (select jsonb_build_object('campaign',coalesce(utm_campaign,'(no campaign tag)'),'source',utm_source,'medium',utm_medium,'content',utm_content,'platform',platform,'ch',channel,'views',count(*),'visitors',count(distinct visitor_id)) x from v where channel in ('meta_paid','meta_click') group by utm_campaign,utm_source,utm_medium,utm_content,platform,channel order by count(*) desc limit 30) q)
  ) into r;
  return r;
end $function$;
CREATE OR REPLACE FUNCTION public.sizing_stats(p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d int := greatest(1, least(coalesce(p_days, 30), 365)); r jsonb;
begin
  if not public.admin_tab_allowed('Analytics') then raise exception 'Only an owner, or someone given edit on the Analytics tab, can see this'; end if;
  select jsonb_build_object(
    'total',  (select coalesce(sum(n),0) from public.sizing_stats where day > current_date - d),
    'inbody', (select coalesce(sum(n),0) from public.sizing_stats where day > current_date - d and inbody),
    'days',   (select count(distinct day) from public.sizing_stats where day > current_date - d),
    'bySize', (select coalesce(jsonb_object_agg(size, n), '{}'::jsonb)
                 from (select size, sum(n) as n from public.sizing_stats where day > current_date - d group by size) s)
  ) into r;
  return r;
end $function$;
CREATE OR REPLACE FUNCTION public.service_report(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tz text := 'Africa/Cairo';
begin
  if not public.admin_tab_allowed('Service KPIs') then raise exception 'Only an owner, or someone given edit on the Service KPIs tab, can see this'; end if;
  return (with c as (
      select ch.*,
        (select extract(epoch from (min(m.created_at) filter (where m.sender_role = 'staff') - min(m.created_at) filter (where m.sender_role = 'customer'))) from chat_messages m where m.chat_id = ch.id) as frt,
        case when ch.closed_at is not null then extract(epoch from ch.closed_at - coalesce(ch.claimed_at, ch.created_at)) end as aht,
        -- first contact resolution: customer said "resolved" AND did not contact us again within 7 days
        case when ch.resolved is not null and ch.closed_at is not null then
          (ch.resolved and not exists (select 1 from chats x where x.user_id = ch.user_id and x.id <> ch.id and x.created_at > ch.closed_at and x.created_at <= ch.closed_at + interval '7 days')) end as fcr
      from chats ch where (ch.created_at at time zone tz)::date between p_from and p_to)
    select jsonb_build_object(
      'total', (select count(*) from c), 'closed', (select count(*) from c where status = 'closed'), 'surveyed', (select count(*) from c where rating is not null),
      'csat', (select round(avg(rating), 2) from c),
      'csat_pct', (select round(100.0 * count(*) filter (where rating >= 4) / nullif(count(rating), 0)) from c),
      'ease', (select round(avg(ease), 2) from c),
      'ease_pct', (select round(100.0 * count(*) filter (where ease >= 4) / nullif(count(ease), 0)) from c),
      'nps', (select round(100.0 * (count(*) filter (where nps >= 9) - count(*) filter (where nps <= 6)) / nullif(count(nps), 0)) from c),
      'promoters', (select count(*) from c where nps >= 9), 'passives', (select count(*) from c where nps between 7 and 8), 'detractors', (select count(*) from c where nps <= 6),
      'fcr', (select round(100.0 * count(*) filter (where fcr) / nullif(count(fcr), 0)) from c),
      'aht', (select round(avg(aht)) from c where aht is not null), 'frt', (select round(avg(frt)) from c where frt is not null),
      'by_agent', (select coalesce(jsonb_agg(jsonb_build_object('name', agent_name(claimed_by), 'chats', n, 'aht', aht, 'frt', frt, 'fcr', fcr, 'nps', nps, 'ease', ease, 'csat', csat)), '[]'::jsonb) from (
          select claimed_by, count(*) n, round(avg(aht)) aht, round(avg(frt)) frt,
                 round(100.0 * count(*) filter (where fcr) / nullif(count(fcr), 0)) fcr,
                 round(100.0 * (count(*) filter (where nps >= 9) - count(*) filter (where nps <= 6)) / nullif(count(nps), 0)) nps,
                 round(avg(ease), 2) ease, round(avg(rating), 2) csat
          from c where claimed_by is not null group by claimed_by) t),
      'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'chats', n, 'csat', a) order by d), '[]'::jsonb) from (select (created_at at time zone tz)::date d, count(*) n, round(avg(rating), 2) a from c group by 1) t),
      'recent', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'customer', customer_name, 'rating', rating, 'nps', nps, 'ease', ease, 'resolved', resolved, 'feedback', feedback, 'agent', claimed_name, 'at', closed_at) order by closed_at desc), '[]'::jsonb)
                 from (select * from c where rating is not null order by closed_at desc limit 50) r2)));
end $function$;
CREATE OR REPLACE FUNCTION public.agent_report(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tz text := 'Africa/Cairo';
begin
  if not public.admin_tab_allowed('Agents') then raise exception 'Only an owner, or someone given edit on the Agents tab, can see this'; end if;
  perform presence_sweep();
  return jsonb_build_object(
   'agents', coalesce((select jsonb_agg(x order by x->>'name') from (
     select jsonb_build_object('name', agent_name(p.id), 'role', p.role, 'status', coalesce(ap.status, 'offline'),
       'first_login', (select min(login_at) from agent_logins l where l.user_id = p.id and (l.login_at at time zone tz)::date between p_from and p_to),
       'last_logout', (select max(coalesce(logout_at, last_seen)) from agent_logins l where l.user_id = p.id and (l.login_at at time zone tz)::date between p_from and p_to),
       'online_s', (select coalesce(sum(extract(epoch from coalesce(logout_at, now()) - login_at)), 0) from agent_logins l where l.user_id = p.id and (l.login_at at time zone tz)::date between p_from and p_to),
       'available_s', (select coalesce(sum(extract(epoch from coalesce(ended_at, now()) - started_at)), 0) from presence_log g where g.user_id = p.id and g.status = 'available' and (g.started_at at time zone tz)::date between p_from and p_to),
       'break_s', (select coalesce(sum(extract(epoch from coalesce(ended_at, now()) - started_at)), 0) from presence_log g where g.user_id = p.id and g.status = 'break' and (g.started_at at time zone tz)::date between p_from and p_to),
       'breaks', (select count(*) from presence_log g where g.user_id = p.id and g.status = 'break' and (g.started_at at time zone tz)::date between p_from and p_to),
       'chats', (select count(*) from chats c where c.claimed_by = p.id and (c.created_at at time zone tz)::date between p_from and p_to),
       'avg_rating', (select round(avg(rating), 2) from chats c where c.claimed_by = p.id and (c.created_at at time zone tz)::date between p_from and p_to)) as x
     from profiles p left join agent_presence ap on ap.user_id = p.id where p.role in ('owner','support') and p.status = 'approved') t), '[]'),
   'breaks', coalesce((select jsonb_agg(jsonb_build_object('name', agent_name(g.user_id), 'start', g.started_at, 'end', g.ended_at, 'secs', extract(epoch from coalesce(g.ended_at, now()) - g.started_at)) order by g.started_at desc)
     from (select * from presence_log where status = 'break' and (started_at at time zone tz)::date between p_from and p_to order by started_at desc limit 300) g), '[]'),
   'logins', coalesce((select jsonb_agg(jsonb_build_object('name', agent_name(l.user_id), 'in', l.login_at, 'out', coalesce(l.logout_at, case when l.last_seen < now() - interval '3 minutes' then l.last_seen end), 'secs', extract(epoch from coalesce(l.logout_at, l.last_seen) - l.login_at)) order by l.login_at desc)
     from (select * from agent_logins where (login_at at time zone tz)::date between p_from and p_to order by login_at desc limit 300) l), '[]'));
end $function$;
CREATE OR REPLACE FUNCTION public.customer_lookup(p_q text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare q text := btrim(coalesce(p_q,'')); e text; ph text; r jsonb; isb boolean;
begin
  if not coalesce(public.admin_tab_allowed('Customers'),false) then raise exception 'Only an owner, or someone given edit on the Customers tab, can look a customer up'; end if;
  if length(q) < 5 or length(q) > 120 then raise exception 'Enter a full email or phone number'; end if;
  if position('@' in q) > 0 then e := norm_email(q); else ph := norm_phone(q); end if;
  select exists (select 1 from blocked_contacts b where (e is not null and b.kind='email' and b.value=e) or (ph is not null and b.kind='phone' and b.value=ph)) into isb;
  select jsonb_build_object('kind', case when e is not null then 'email' else 'phone' end, 'key', coalesce(e, ph), 'blocked', isb,
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'number',o.order_number,'created_at',o.created_at,'status',o.status,'payment_method',o.payment_method,'total',o.total,'customer_name',o.customer_name,'items',o.items) order by o.created_at desc) from orders o where (e is not null and norm_email(o.email)=e) or (ph is not null and norm_phone(o.phone)=ph)),'[]'::jsonb)) into r;
  return r;
end $function$;
CREATE OR REPLACE FUNCTION public.confirm_payment(p_order bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.admin_tab_edit('Orders') then raise exception 'Only an owner, or someone given edit on the Orders tab, can confirm payments'; end if;
  update orders set payment_status = 'received' where id = p_order and payment_status = 'awaiting';
  insert into order_events(order_id, status, by_role) values (p_order, 'payment received', coalesce(my_role(), 'owner'));
end $function$;
CREATE OR REPLACE FUNCTION public.refund_order(p_order bigint, p_amount numeric, p_reason text, p_returned boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o orders; it jsonb; q int; sz text;
begin
  if not public.admin_tab_edit('Orders') then raise exception 'Only an owner, or someone given edit on the Orders tab, can refund'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.refund_status = 'refunded' then raise exception 'This order is already refunded'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.total then raise exception 'Refund must be between 1 and the order total (% EGP)', o.total; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short note for the refund'; end if;
  -- STOCK BY SIZE: only when the owner says the item came back, and only when cancelling has not
  -- already returned it. Each line goes back on the size that was taken.
  if coalesce(p_returned, false) and o.status <> 'cancelled' then
    for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
      q := greatest(coalesce((it->>'qty')::int, 1), 1);
      sz := lower(btrim(coalesce(it->>'size', '')));
      if sz <> '' and sz <> 'custom' then
        update product_sizes s set stock = s.stock + q
          from products p
         where p.id = s.product_id and p.slug = it->>'color' and s.size = sz;
      end if;
    end loop;
  end if;
  update orders set refund_status = 'refunded', refund_amount = p_amount, refund_reason = left(trim(p_reason), 500), refunded_at = now() where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'refunded', 'owner');
end $function$;
CREATE OR REPLACE FUNCTION public.cancel_order(p_order bigint, p_reason text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o orders; r text := my_role(); it jsonb; q int; sz text;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = 'cancelled' then raise exception 'This order is already cancelled'; end if;
  if o.status = 'delivered' then raise exception 'A delivered order cannot be cancelled. Use a refund instead.'; end if;
  if public.admin_tab_edit('Orders') then null;
  elsif o.user_id = auth.uid() then
    if o.status not in ('new', 'obtaining material') then raise exception 'This order can no longer be cancelled because we have started making it. Please contact us.'; end if;
  else raise exception 'Not allowed'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short reason for the cancellation'; end if;
  -- STOCK BY SIZE: put the stock back on the size that was taken, not on the product as a whole
  for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    sz := lower(btrim(coalesce(it->>'size', '')));
    if sz <> '' and sz <> 'custom' then
      update product_sizes s set stock = s.stock + q
        from products p
       where p.id = s.product_id and p.slug = it->>'color' and s.size = sz;
    end if;
  end loop;
  update orders set status = 'cancelled', cancel_reason = left(trim(p_reason), 500), cancelled_by = case when public.admin_tab_edit('Orders') then 'owner' else 'customer' end,
         cancelled_at = now(), refund_status = case when payment_status = 'received' then 'due' else 'none' end where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'cancelled', coalesce(r, 'customer'));
  return o.order_number;
end $function$;
CREATE OR REPLACE FUNCTION public.set_order_status(p_order bigint, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := my_role(); f text[] := order_flow(); cur text; photo text; pay text; i int; c int;
begin
  select status, product_photo, payment_status into cur, photo, pay from orders where id = p_order;
  if cur is null then raise exception 'Order not found'; end if;
  if cur = 'cancelled' then raise exception 'This order is cancelled'; end if;
  if pay = 'awaiting' and p_status <> 'cancelled' and p_status is distinct from cur then
    raise exception 'This InstaPay transfer is not confirmed yet. Nothing goes to manufacturing or delivery until you press "Confirm payment received" on this order.';
  end if;
  i := array_position(f, p_status); c := coalesce(array_position(f, cur), 0);
  if public.admin_tab_edit('Orders') then null;
  elsif r = 'manufacturer' and i between 2 and 6 and i = c + 1 then null;
  elsif r = 'delivery'     and i between 7 and 9 and i = c + 1 then null;
  else raise exception 'This step is not allowed from the current status (%).', cur; end if;
  if p_status = 'ready for pickup' and photo is null and not public.admin_tab_edit('Orders') then raise exception 'Upload the product photo first'; end if;
  update orders set status = p_status where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, p_status, r);
end $function$;
CREATE OR REPLACE FUNCTION public.set_order_photo(p_order bigint, p_url text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (my_role() in ('manufacturer','owner') or public.admin_tab_edit('Orders')) then raise exception 'Not allowed'; end if;
  update orders set product_photo = p_url where id = p_order;
end $function$;
CREATE OR REPLACE FUNCTION public.size_request_set_status(p_id uuid, p_status text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare em text;
begin
  if not public.admin_tab_edit('Size') then raise exception 'Only an owner, or someone given edit on the Size tab, can move a size request'; end if;
  if p_status not in ('new','ready','sent','resolved','cancelled') then raise exception 'Unknown status: %', p_status; end if;
  select email into em from public.profiles where id = auth.uid();
  update public.pattern_measures
     set status = p_status, status_at = now(), status_by = auth.uid(), status_by_email = coalesce(em, auth.jwt() ->> 'email')
   where id = p_id;
  if not found then raise exception 'No such request'; end if;
  return jsonb_build_object('ok', true, 'status', p_status);
end $function$;
CREATE OR REPLACE FUNCTION public.agent_login()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  perform presence_sweep();
  if exists (select 1 from agent_logins where user_id = auth.uid() and logout_at is null) then
    update agent_logins set last_seen = now() where user_id = auth.uid() and logout_at is null;
  else insert into agent_logins(user_id) values (auth.uid()); end if;
  insert into agent_presence(user_id) values (auth.uid()) on conflict (user_id) do update set last_seen = now();
end $function$;
CREATE OR REPLACE FUNCTION public.agent_logout()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then return; end if;
  update presence_log set ended_at = now() where user_id = auth.uid() and ended_at is null;
  update agent_logins set logout_at = now() where user_id = auth.uid() and logout_at is null;
  update agent_presence set status = 'offline', since = now() where user_id = auth.uid();
end $function$;
CREATE OR REPLACE FUNCTION public.set_presence(p text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  if p not in ('available','break','offline') then raise exception 'Invalid status'; end if;
  perform agent_login();
  if (select status from agent_presence where user_id = auth.uid()) = p then return; end if;
  update presence_log set ended_at = now() where user_id = auth.uid() and ended_at is null;
  if p <> 'offline' then insert into presence_log(user_id, status) values (auth.uid(), p); end if;
  update agent_presence set status = p, since = now(), last_seen = now() where user_id = auth.uid();
end $function$;
CREATE OR REPLACE FUNCTION public.staff_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (is_staff() or public.admin_tab_allowed('Chat')) then raise exception 'Not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', agent_name(p.id), 'status', coalesce(ap.status, 'offline')))
                   from profiles p left join agent_presence ap on ap.user_id = p.id where p.role in ('owner','support') and p.status = 'approved'), '[]');
end $function$;
CREATE OR REPLACE FUNCTION public.chat_claim(p_chat bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats; nm text;
begin
  if not (is_staff() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  select * into ch from chats where id = p_chat for update; if not found then raise exception 'Chat not found'; end if;
  if ch.status = 'closed' then raise exception 'This chat is closed'; end if;
  if my_role() = 'support' and coalesce((select status from agent_presence where user_id = auth.uid()), 'offline') <> 'available' then
    raise exception 'Set yourself to Available before taking chats'; end if;
  if ch.claimed_by is not null and ch.claimed_by <> auth.uid() and not public.admin_tab_edit('Chat') then raise exception 'Already taken by %', ch.claimed_name; end if;
  nm := agent_name(auth.uid());
  update chats set status = 'claimed', claimed_by = auth.uid(), claimed_name = nm, claimed_at = coalesce(claimed_at, now()) where id = p_chat;
  insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'system', nm, nm || ' joined the chat');
end $function$;
CREATE OR REPLACE FUNCTION public.chat_close(p_chat bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats;
begin
  select * into ch from chats where id = p_chat for update; if not found then raise exception 'Chat not found'; end if;
  if not (ch.user_id = auth.uid() or ch.claimed_by = auth.uid() or public.admin_tab_edit('Chat')) then raise exception 'Not allowed'; end if;
  if ch.status = 'closed' then return; end if;
  update chats set status = 'closed', closed_at = now() where id = p_chat;
  insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'system', '', 'Chat closed');
end $function$;
CREATE OR REPLACE FUNCTION public.chat_send(p_chat bigint, p_body text, p_as text DEFAULT 'auto'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats; nm text;
begin
  select * into ch from chats where id = p_chat; if not found then raise exception 'Chat not found'; end if;
  if ch.status = 'closed' then raise exception 'This chat is closed'; end if;
  if p_as = 'customer' or (p_as = 'auto' and ch.user_id = auth.uid()) then
    if ch.user_id <> auth.uid() then raise exception 'Not your chat'; end if;
    select coalesce(nullif(full_name,''), split_part(email,'@',1)) into nm from profiles where id = auth.uid();
    insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'customer', nm, left(p_body, 2000));
  else
    if not ((is_staff() or public.admin_tab_edit('Chat')) and ch.claimed_by = auth.uid()) then raise exception 'Only the agent who took this chat can reply'; end if;
    insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'staff', agent_name(auth.uid()), left(p_body, 2000));
  end if;
end $function$;
CREATE OR REPLACE FUNCTION public.chat_transfer(p_chat bigint, p_to uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch chats; nm text;
begin
  select * into ch from chats where id = p_chat for update; if not found then raise exception 'Chat not found'; end if;
  if ch.status = 'closed' then raise exception 'This chat is closed'; end if;
  if not (ch.claimed_by = auth.uid() or public.admin_tab_edit('Chat')) then raise exception 'Only the agent who took this chat can transfer it'; end if;
  if not exists (select 1 from profiles where id = p_to and role in ('owner','support') and status = 'approved') then raise exception 'That person cannot take chats'; end if;
  nm := agent_name(p_to);
  update chats set claimed_by = p_to, claimed_name = nm where id = p_chat;
  insert into chat_messages(chat_id, sender_role, sender_name, body) values (p_chat, 'system', nm, 'Chat transferred to ' || nm);
end $function$;
-- ---------------------------------------------------------------------------------------------
-- 4. Narrow readers for the tabs that work from orders but do not show a customer's order.
--    Staff speed gets timings, Pattern maker gets garment sizes, Discounts gets code usage.
--    None of them returns a name, a phone, an address or a price.
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_orders_for(p_tab text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_tab_edit(p_tab) then raise exception 'Not allowed'; end if;
  if p_tab = 'Staff speed' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'id', o.id, 'order_number', o.order_number, 'status', o.status,
             'created_at', o.created_at, 'delivered_at', o.delivered_at,
             'cancelled_at', o.cancelled_at, 'deleted_at', o.deleted_at) order by o.id)
           from public.orders o), '[]'::jsonb);
  elsif p_tab = 'Pattern maker' then
    return coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
             select jsonb_build_object('id', o.id, 'order_number', o.order_number, 'status', o.status,
               'created_at', o.created_at,
               'items', coalesce((select jsonb_agg(jsonb_build_object('name', i->>'name', 'size', i->'size',
                          'sizeDetail', i->'sizeDetail', 'qty', i->'qty'))
                        from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) i), '[]'::jsonb)) as x
             from public.orders o where o.status <> 'cancelled'
             order by o.created_at desc limit 100) s), '[]'::jsonb);
  elsif p_tab = 'Marketing' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'created_at', o.created_at, 'total', o.total, 'status', o.status,
             'deleted_at', o.deleted_at) order by o.id)
           from (select * from public.orders order by id desc limit 5000) o), '[]'::jsonb);
  elsif p_tab = 'Discounts' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'discount_code', o.discount_code, 'discount_amount', o.discount_amount,
             'cancelled_at', o.cancelled_at) order by o.id)
           from (select * from public.orders
                  where discount_code is not null and deleted_at is null
                  order by id limit 2000) o), '[]'::jsonb);
  end if;
  raise exception 'Unknown view: %', p_tab;
end $$;
revoke all on function public.admin_orders_for(text) from public;
grant execute on function public.admin_orders_for(text) to authenticated;

create or replace function public.admin_order_events_for(p_tab text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_tab_edit(p_tab) then raise exception 'Not allowed'; end if;
  if p_tab = 'Staff speed' then
    return coalesce((select jsonb_agg(jsonb_build_object(
             'order_id', e.order_id, 'status', e.status, 'by_role', e.by_role,
             'created_at', e.created_at) order by e.id)
           from public.order_events e), '[]'::jsonb);
  end if;
  raise exception 'Unknown view: %', p_tab;
end $$;
revoke all on function public.admin_order_events_for(text) from public;
grant execute on function public.admin_order_events_for(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 5. The Size tab's own SQL file must not undo this if it is ever re-run: its grant, revoke and
--    allowed functions now delegate here (see sql/size-requests.sql, same commit).
-- ---------------------------------------------------------------------------------------------

-- ---------------------------------------------------------------------------------------------
-- 6. Take every page away from one account in one call, for the "Remove all access" button.
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_tab_revoke_all(p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid; me uuid := auth.uid(); me_email text; gone text[];
begin
  if not public.is_owner() then raise exception 'Only an owner can change admin access'; end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return jsonb_build_object('ok', false, 'error', 'No account with that address.'); end if;
  select email into me_email from auth.users where id = me;
  select array_agg(tab) into gone from public.admin_tab_access where user_id = uid;
  delete from public.admin_tab_access where user_id = uid;
  delete from public.size_tab_access where user_id = uid;
  if gone is not null then
    insert into public.admin_tab_log(action, tab, target_user, target_email, actor, actor_email)
      select 'revoke', t, uid, lower(btrim(p_email)), me, me_email from unnest(gone) t;
  end if;
  return jsonb_build_object('ok', true, 'removed', to_jsonb(coalesce(gone,'{}'::text[])));
end $$;
revoke all on function public.admin_tab_revoke_all(text) from public;
grant execute on function public.admin_tab_revoke_all(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 7. Three tables the first pass missed, found by checking every page against its own table.
-- ---------------------------------------------------------------------------------------------
-- Categories: a hidden category is still visible to the pages that manage them.
drop policy if exists "public reads categories" on public.categories;
create policy "public reads categories" on public.categories for select
  using (active or (select public.admin_tab_edit('Categories')) or (select public.admin_tab_edit('Products')));

-- InstaPay instruction links are the Orders page's.
drop policy if exists "owner reads instapay links" on public.instapay_links;
create policy "owner reads instapay links" on public.instapay_links for select
  using ((select public.admin_tab_edit('Orders')));

-- The six size numbers on a product row are the Products page's.
drop policy if exists "owner writes sizes" on public.product_sizes;
create policy "owner writes sizes" on public.product_sizes for all
  using ((select public.admin_tab_edit('Products')))
  with check ((select public.admin_tab_edit('Products')));
