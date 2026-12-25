-- Undo for sql/reviews-product.sql
-- Drops only what that file added. RLS was already on and the four policies that were there before
-- (mfa_gate, anyone sends feedback, owner manages, public sees visible) are untouched by it, so
-- they stay exactly as they are.
drop policy if exists reviews_public_read on public.reviews;
drop index if exists public.reviews_product_idx;
alter table public.reviews drop column if exists product_id;
