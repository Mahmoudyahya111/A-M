-- ERP cost privacy: keep unit costs and supplier names out of public reads.
--
-- Before: policy "anyone reads settings" on public.site_settings for select using (true)
--   made every row of the table readable by anyone holding the store's public key. The ERP
--   tab stores per-product unit cost and supplier name in site_settings key 'erp_costs', so
--   the first saved cost would have been readable by any visitor or competitor.
-- After: only the keys the public pages actually read are readable by everyone. The owner
--   still reads and writes every row through the unchanged "owner writes settings" policy.
--
-- Applied to the live project (vjnaaubbxpqlolvgtweo) on 2026-12-10.

create policy "anyone reads public settings" on public.site_settings
  for select to public
  using (
    key = any (array['pixel', 'instapay', 'chat_enabled', 'chat_schedule'])
    or coalesce(public.is_owner(), false)
  );

drop policy if exists "anyone reads settings" on public.site_settings;

-- Revert (restores the old blanket read):
--   drop policy if exists "anyone reads public settings" on public.site_settings;
--   create policy "anyone reads settings" on public.site_settings for select using (true);
