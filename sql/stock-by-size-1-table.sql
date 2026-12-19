-- TELEGANT - stock per size. Step 1 of 2: the table, who may read it, who may write it,
-- and the rule that keeps products.stock equal to the sum of its sizes.
-- Run once in Supabase > SQL Editor. Safe to run twice (everything is "if not exists" / "or replace").

-- 1) one row per product and size. A product is one model in one colour, so size is the only
--    thing left to count. Custom-size orders are made to measure and are not counted here.
create table if not exists public.product_sizes (
  product_id bigint not null references public.products(id) on delete cascade,
  size       text   not null check (size in ('s','m','l','xl','xxl','xxxl')),
  stock      integer not null default 0 check (stock >= 0),
  primary key (product_id, size)
);
create index if not exists product_sizes_product_idx on public.product_sizes(product_id);

-- 2) the same audience as products: everyone may read (the shop needs it), only the owner may write.
alter table public.product_sizes enable row level security;
drop policy if exists "public sees sizes" on public.product_sizes;
create policy "public sees sizes" on public.product_sizes for select using (true);
drop policy if exists "owner writes sizes" on public.product_sizes;
create policy "owner writes sizes" on public.product_sizes for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
grant select, insert, update, delete on public.product_sizes to anon, authenticated;

-- 3) splitting a single number across the six sizes. The remainder goes to the larger sizes,
--    so 15 becomes 2,2,2,3,3,3 and 2 becomes 0,0,0,0,1,1. Used by the migration and by every
--    new product, so a product added from the admin never starts without its size rows.
create or replace function public.spread_sizes(p_total integer)
returns table(size text, qty integer)
language sql immutable set search_path = public as $$
  with t as (select greatest(coalesce(p_total, 0), 0) as n),
       s as (select * from (values ('s',1),('m',2),('l',3),('xl',4),('xxl',5),('xxxl',6)) v(size, ord))
  select s.size, (t.n / 6) + case when s.ord > 6 - (t.n % 6) then 1 else 0 end
  from t, s order by s.ord
$$;

-- 4) products.stock stays, as the maintained total. Anything that already reads it (the shop's
--    out-of-stock button, the ERP totals, the admin low-stock list) keeps working unchanged,
--    and it can never drift from the size rows because every size change rolls up into it.
create or replace function public.product_sizes_rollup()
returns trigger language plpgsql security definer set search_path = public as $$
declare pid bigint;
begin
  pid := coalesce(new.product_id, old.product_id);
  update products p set stock = coalesce((select sum(s.stock) from product_sizes s where s.product_id = p.id), 0)
   where p.id = pid;
  return null;
end $$;
drop trigger if exists product_sizes_rollup_trg on public.product_sizes;
create trigger product_sizes_rollup_trg after insert or update or delete on public.product_sizes
  for each row execute function public.product_sizes_rollup();

-- 5) a new product gets its six size rows, split from the stock the admin typed, so the editor
--    and the ERP always have something to edit rather than an empty box.
create or replace function public.product_sizes_init()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into product_sizes(product_id, size, stock)
    select new.id, s.size, s.qty from spread_sizes(new.stock) s
    on conflict (product_id, size) do nothing;
  return null;
end $$;
drop trigger if exists product_sizes_init_trg on public.products;
create trigger product_sizes_init_trg after insert on public.products
  for each row execute function public.product_sizes_init();
