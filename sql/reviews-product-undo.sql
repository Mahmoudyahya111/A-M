-- Undo for sql/reviews-product.sql
drop policy if exists reviews_public_read on public.reviews;
drop index if exists public.reviews_product_idx;
alter table public.reviews drop column if exists product_id;
