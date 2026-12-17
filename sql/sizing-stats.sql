-- Size guide outcomes, counted without identifying anyone (17 Dec 2026)
-- What this does, and nothing else:
--   1. New table public.sizing_stats. One row per day, per size, per whether the InBody figures
--      were used, holding a single number: how many times that outcome was reached. There is no id,
--      no session, no visitor id, no email, no address, no IP, no exact time, and no row per visit,
--      so nothing here can be joined back to a person, not even by elimination.
--   2. public.count_sizing(p_size, p_inbody): the only thing a visitor's browser can call. It accepts
--      one of the six chart sizes and a boolean, and adds one to that day's counter. Anything else is
--      ignored silently.
--   3. public.sizing_stats(p_days): owner-only read of the totals for the last N days.
-- The table itself is readable by nobody: both anon and authenticated have every privilege revoked,
-- and the owner reads through the function.
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- Undo, in this order:
--   drop function if exists public.sizing_stats(integer);
--   drop function if exists public.count_sizing(text, boolean);
--   drop table if exists public.sizing_stats;

create table if not exists public.sizing_stats (
  day date not null,
  size text not null,
  inbody boolean not null default false,
  n integer not null default 0,
  primary key (day, size, inbody)
);

alter table public.sizing_stats enable row level security;
revoke all on public.sizing_stats from anon, authenticated;

create or replace function public.count_sizing(p_size text, p_inbody boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare s text := lower(coalesce(nullif(p_size,''),''));
begin
  if s not in ('s','m','l','xl','xxl','xxxl') then return; end if;
  insert into public.sizing_stats(day, size, inbody, n) values (current_date, s, coalesce(p_inbody,false), 1)
  on conflict (day, size, inbody) do update set n = public.sizing_stats.n + 1;
end $$;
revoke all on function public.count_sizing(text, boolean) from public;
grant execute on function public.count_sizing(text, boolean) to anon, authenticated;

create or replace function public.sizing_stats(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 365)); r jsonb;
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  select jsonb_build_object(
    'total',  (select coalesce(sum(n),0) from public.sizing_stats where day > current_date - d),
    'inbody', (select coalesce(sum(n),0) from public.sizing_stats where day > current_date - d and inbody),
    'days',   (select count(distinct day) from public.sizing_stats where day > current_date - d),
    'bySize', (select coalesce(jsonb_object_agg(size, n), '{}'::jsonb)
                 from (select size, sum(n) as n from public.sizing_stats where day > current_date - d group by size) s)
  ) into r;
  return r;
end $$;
revoke all on function public.sizing_stats(integer) from public;
grant execute on function public.sizing_stats(integer) to authenticated;
