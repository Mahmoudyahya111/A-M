-- #312 The registration numbers in the website footer.
--
-- The Tax tab (Admin > Money > Tax > Settings) writes site_settings 'seller_legal' in the same save
-- as the tax settings: the commercial register number, the tax registration number and the VAT
-- registration number, and nothing else. The footer of the public site reads that one key.
--
-- Visitors are signed out, so this one key has to be readable by anyone. It is a separate key from
-- 'tax_cfg' on purpose: tax_cfg carries the payroll and the employee count and stays private. This
-- policy is permissive and additive - it ORs with the existing "anyone reads public settings" rule
-- and does not change it, so nothing that was readable before changes and nothing else becomes
-- readable now.
--
-- Applied to the live project on 20 December 2026.

create policy "anyone reads seller details" on public.site_settings
  for select
  using (key = 'seller_legal');

-- UNDO (run this to put the table back exactly as it was):
-- drop policy "anyone reads seller details" on public.site_settings;
