-- Undo of stock-by-size-1-table.sql. Run only if the change has to be taken out.
-- products.stock is left exactly as it is (it is still the maintained total of the size rows,
-- so it is already correct), and nothing that reads it changes.
drop trigger if exists product_sizes_init_trg on public.products;
drop trigger if exists product_sizes_rollup_trg on public.product_sizes;
drop function if exists public.product_sizes_init();
drop function if exists public.product_sizes_rollup();
drop function if exists public.spread_sizes(integer);
drop table if exists public.product_sizes;
