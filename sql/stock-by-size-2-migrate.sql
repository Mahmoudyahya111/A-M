-- TELEGANT - stock per size. Step 2 of 2: give every product its six size rows, split from the
-- single number it has today. Run once in Supabase > SQL Editor, after step 1.
-- Existing rows are never overwritten, so running it again after the numbers have been corrected
-- by hand changes nothing.

insert into public.product_sizes(product_id, size, stock)
select p.id, s.size, s.qty
from public.products p cross join lateral public.spread_sizes(p.stock) s
on conflict (product_id, size) do nothing;

-- Check: every product's total must still be the number it had before this ran.
-- (products.stock is rolled up from the size rows, so this is the sum of the six rows.)
select p.id, p.name_en, p.stock as total_now,
       (select sum(s.stock) from public.product_sizes s where s.product_id = p.id) as size_sum,
       (select string_agg(s.size || ':' || s.stock, ' ' order by array_position(array['s','m','l','xl','xxl','xxxl'], s.size))
          from public.product_sizes s where s.product_id = p.id) as by_size
from public.products p order by p.id;
