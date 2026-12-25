-- Reviews can belong to one product, or to the shop as a whole.
-- A review with product_id IS NULL is a shop review: it shows in the shop-wide block and never
-- claims to be about a product. Nothing is back-filled: the rows that exist stay shop-wide.
alter table public.reviews add column if not exists product_id bigint references public.products(id) on delete set null;
create index if not exists reviews_product_idx on public.reviews (product_id) where product_id is not null;

-- The storefront reads published reviews only. This is the same rule the admin already applies
-- with `visible`; the policy makes it true for an anonymous visitor as well.
alter table public.reviews enable row level security;
drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews
  for select to anon, authenticated
  using (visible = true);
