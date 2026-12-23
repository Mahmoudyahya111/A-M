-- TELEGANT - the Settings button that clears order and payment history.
--
-- What it never touches: every auth user, every profile, every role, every access grant
-- (admin_tab_access, size_tab_access), and every owner account. It does not delete a person on
-- payroll, a product, a price, a setting, a category mapping or a chart of accounts.
--
-- Two functions and nothing else. Nothing calls them on a schedule, no trigger fires them, and the
-- page can only call them with a backup fingerprint that matches the data at that moment.
--
-- Run this file once in the Supabase SQL editor. Undo: sql/owner-clear-history-undo.sql

create or replace function public.clear_history_backup()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare b jsonb;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'owner' and status = 'approved') then
    raise exception 'Only an owner account can take this backup.';
  end if;

  b := jsonb_build_object(
    'book_accounts_note', 'accounts are kept; only entries and lines are exported',
    'orders',          coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from orders t), '[]'::jsonb),
    'order_events',    coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from order_events t), '[]'::jsonb),
    'order_deletions', coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from order_deletions t), '[]'::jsonb),
    'order_emails',    coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from order_emails t), '[]'::jsonb),
    'instapay_links',  coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from instapay_links t), '[]'::jsonb),
    'ledger',          coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from ledger t), '[]'::jsonb),
    'ledger_docs',     coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from ledger_docs t), '[]'::jsonb),
    'book_journal',    coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from book_journal t), '[]'::jsonb),
    'book_lines',      coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from book_lines t), '[]'::jsonb),
    'book_issues',     coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from book_issues t), '[]'::jsonb),
    'book_periods',    coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from book_periods t), '[]'::jsonb),
    'pay_runs',        coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from pay_runs t), '[]'::jsonb),
    'pay_lines',       coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from pay_lines t), '[]'::jsonb),
    'pay_items',       coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from pay_items t), '[]'::jsonb),
    'pay_slip_sends',  coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from pay_slip_sends t), '[]'::jsonb)
  );

  return jsonb_build_object(
    'taken_at', now(),
    'fingerprint', md5(b::text),
    'counts', jsonb_build_object(
      'orders', (select count(*) from orders),
      'order_events', (select count(*) from order_events),
      'order_deletions', (select count(*) from order_deletions),
      'order_emails', (select count(*) from order_emails),
      'instapay_links', (select count(*) from instapay_links),
      'ledger', (select count(*) from ledger),
      'ledger_docs', (select count(*) from ledger_docs),
      'book_journal', (select count(*) from book_journal),
      'book_lines', (select count(*) from book_lines),
      'book_issues', (select count(*) from book_issues),
      'book_periods', (select count(*) from book_periods),
      'pay_runs', (select count(*) from pay_runs),
      'pay_lines', (select count(*) from pay_lines),
      'pay_items', (select count(*) from pay_items),
      'pay_slip_sends', (select count(*) from pay_slip_sends)
    ),
    'data', b
  );
end $$;

create or replace function public.owner_clear_history(p_phrase text, p_fingerprint text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare b jsonb; before_c jsonb; after_c jsonb; bk jsonb;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'owner' and status = 'approved') then
    raise exception 'Only an owner account can clear history.';
  end if;
  if p_phrase is distinct from 'CLEAR HISTORY' then
    raise exception 'Type CLEAR HISTORY exactly to confirm.';
  end if;

  bk := clear_history_backup();
  b := bk->'data';
  if md5(b::text) is distinct from p_fingerprint then
    raise exception 'The backup you downloaded does not match the data now. Download the backup again, then press clear.';
  end if;
  before_c := bk->'counts';

  delete from pay_items;
  delete from pay_lines;
  delete from pay_slip_sends;
  delete from pay_runs;
  delete from book_issues;
  delete from book_lines;
  delete from book_journal;
  delete from ledger_docs;
  delete from ledger;
  delete from order_emails;
  delete from order_events;
  delete from order_deletions;
  delete from instapay_links;
  delete from orders;
  delete from book_periods;

  after_c := jsonb_build_object(
    'orders', (select count(*) from orders),
    'order_events', (select count(*) from order_events),
    'order_deletions', (select count(*) from order_deletions),
    'order_emails', (select count(*) from order_emails),
    'instapay_links', (select count(*) from instapay_links),
    'ledger', (select count(*) from ledger),
    'ledger_docs', (select count(*) from ledger_docs),
    'book_journal', (select count(*) from book_journal),
    'book_lines', (select count(*) from book_lines),
    'book_issues', (select count(*) from book_issues),
    'book_periods', (select count(*) from book_periods),
    'pay_runs', (select count(*) from pay_runs),
    'pay_lines', (select count(*) from pay_lines),
    'pay_items', (select count(*) from pay_items),
    'pay_slip_sends', (select count(*) from pay_slip_sends)
  );

  return jsonb_build_object('deleted', before_c, 'left', after_c,
    'users_kept', (select count(*) from profiles),
    'owners_kept', (select count(*) from profiles where role = 'owner'));
end $$;

revoke all on function public.clear_history_backup() from public, anon;
revoke all on function public.owner_clear_history(text, text) from public, anon;
grant execute on function public.clear_history_backup() to authenticated;
grant execute on function public.owner_clear_history(text, text) to authenticated;
