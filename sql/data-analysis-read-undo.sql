-- Undo for sql/data-analysis-read.sql. Drops only the six policies that file added.
drop policy if exists "analysis reads orders" on public.orders;
drop policy if exists "analysis reads order events" on public.order_events;
drop policy if exists "analysis reads ledger" on public.ledger;
drop policy if exists "analysis reads discount codes" on public.discount_codes;
drop policy if exists "analysis reads page events" on public.page_events;
drop policy if exists "analysis reads unit costs" on public.site_settings;
