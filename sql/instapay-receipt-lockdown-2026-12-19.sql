-- TELEGANT - an InstaPay receipt can only be attached to the order it belongs to, 19 Dec 2026
--
-- Found in the security pass of 19 Dec 2026: the private payment-proofs bucket still carried the
-- two upload rules from the first checkout design, written before the private link existed. With
-- them, ANY visitor could write an image into the bucket under guest/, and ANY signed-in account
-- could write into a folder named after its own user id. Nothing in the site uses either path any
-- more: checkout sends no file (cart.html passes payment_proof: null) and the receipt arrives
-- through the private link (instapay.html -> the instapay-receipt function, which writes with the
-- service role).
--
-- After this file the only way a file can enter payment-proofs is that function, and only for the
-- one order its 64-character token belongs to: 14 days, 10 uploads an hour, one order, no reads.
--
-- Run once in Supabase > SQL Editor. Safe to re-run. Nothing is deleted from the bucket, and every
-- receipt already attached stays readable and confirmable exactly as it was.
drop policy if exists "guests upload their proof" on storage.objects;
drop policy if exists "customers upload own proof" on storage.objects;

-- UNDO (puts the two old upload rules back exactly as they were):
-- create policy "guests upload their proof" on storage.objects for insert to anon
--   with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = 'guest'
--   and lower(storage.extension(name)) = any (array['jpg','jpeg','png','webp','heic','heif']));
-- create policy "customers upload own proof" on storage.objects for insert to authenticated
--   with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
