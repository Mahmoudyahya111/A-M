-- Data analysis tab: read access, per person (24 Dec 2026)
--
-- Why this exists: every admin page reads through a policy that names the tab it belongs to, so a
-- person granted one page sees that page's records and nothing else. The new Data analysis tab
-- reads orders, the order timeline, the ledger, discount codes, the page counter and the unit
-- costs, and none of those policies named it: a staff member granted only this page would have
-- opened an empty dashboard with no error, which reads as "the shop sold nothing".
--
-- What it does: adds a SELECT policy per table for admin_tab_allowed('Data analysis'). Nothing
-- else changes. An owner is unaffected (admin_tab_allowed is already true for an owner), no write
-- is granted, no existing policy is dropped or rewritten, and a person without the tab is refused
-- exactly as before. The restrictive mfa_gate policy still applies to every row.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- Undo: sql/data-analysis-read-undo.sql

create policy "analysis reads orders" on public.orders for select
  using ((select public.admin_tab_allowed('Data analysis')));

create policy "analysis reads order events" on public.order_events for select
  using ((select public.admin_tab_allowed('Data analysis')));

create policy "analysis reads ledger" on public.ledger for select
  using ((select public.admin_tab_allowed('Data analysis')));

create policy "analysis reads discount codes" on public.discount_codes for select
  using ((select public.admin_tab_allowed('Data analysis')));

create policy "analysis reads page events" on public.page_events for select
  using ((select public.admin_tab_allowed('Data analysis')));

-- the unit cost per product is what the margin column needs; ERP owns that key today
create policy "analysis reads unit costs" on public.site_settings for select
  using (key = 'erp_costs' and (select public.admin_tab_allowed('Data analysis')));
