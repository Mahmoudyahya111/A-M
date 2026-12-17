-- TELEGANT - owner-only soft delete for orders, with a durable record and a restore path.
-- Run once in the Supabase SQL editor (or apply as-is; it is additive and safe to re-run).
--
-- What this does NOT do: it does not hide a deleted order from anything yet. The read paths
-- are changed in a separate commit, and the admin UI in another, so the database and the
-- screens never disagree about what "deleted" means.

alter table orders add column if not exists deleted_at timestamptz;
alter table orders add column if not exists deleted_by text;
create index if not exists orders_live_idx on orders (created_at desc) where deleted_at is null;

-- The record of every deletion, written in the same transaction as the delete, so the email
-- that follows can fail without losing the information needed to put the order back by hand.
create table if not exists order_deletions (
  id bigserial primary key,
  order_id bigint not null,
  order_number text not null,
  snapshot jsonb not null,
  deleted_by text not null,
  deleted_by_email text,
  deleted_at timestamptz not null default now(),
  emailed boolean not null default false,
  email_error text,
  restored_at timestamptz,
  restored_by text
);
create index if not exists order_deletions_order_idx on order_deletions (order_id);

alter table order_deletions enable row level security;
drop policy if exists "owner reads deletions" on order_deletions;
create policy "owner reads deletions" on order_deletions for select using (is_owner());
grant select on order_deletions to authenticated;
grant usage, select on sequence order_deletions_id_seq to authenticated;

-- Delete: owner only, 100 at a time, writes the snapshot before hiding the row.
create or replace function delete_orders(p_ids bigint[])
returns table (order_id bigint, order_number text, snapshot jsonb)
language plpgsql security definer set search_path = public as $$
declare
  r text := my_role();
  me text;
  it bigint;
  done bigint[] := '{}';
begin
  if r is distinct from 'owner' then raise exception 'Not allowed'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then raise exception 'No orders selected'; end if;
  if array_length(p_ids, 1) > 100 then raise exception 'At most 100 orders at a time'; end if;
  select email into me from profiles where id = auth.uid();
  for it in select unnest(p_ids) loop
    insert into order_deletions (order_id, order_number, snapshot, deleted_by, deleted_by_email)
      select o.id, o.order_number, to_jsonb(o), coalesce(me, 'owner'), me
      from orders o where o.id = it and o.deleted_at is null;
    if found then
      update orders set deleted_at = now(), deleted_by = coalesce(me, 'owner')
        where id = it and deleted_at is null;
      done := done || it;
    end if;
  end loop;
  return query select d.order_id, d.order_number, d.snapshot
    from order_deletions d
    where d.order_id = any(done) and d.restored_at is null
    order by d.id;
end $$;

-- Restore: owner only, same check, clears the two columns and closes the deletion record.
create or replace function restore_orders(p_ids bigint[])
returns int language plpgsql security definer set search_path = public as $$
declare
  r text := my_role();
  me text;
  n int := 0;
begin
  if r is distinct from 'owner' then raise exception 'Not allowed'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then raise exception 'No orders selected'; end if;
  select email into me from profiles where id = auth.uid();
  update orders set deleted_at = null, deleted_by = null
    where id = any(p_ids) and deleted_at is not null;
  get diagnostics n = row_count;
  update order_deletions set restored_at = now(), restored_by = coalesce(me, 'owner')
    where order_id = any(p_ids) and restored_at is null;
  return n;
end $$;

revoke all on function delete_orders(bigint[]) from public;
revoke all on function restore_orders(bigint[]) from public;
grant execute on function delete_orders(bigint[]) to authenticated;
grant execute on function restore_orders(bigint[]) to authenticated;
