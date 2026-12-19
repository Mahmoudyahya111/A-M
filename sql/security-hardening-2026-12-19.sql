-- TELEGANT - security hardening, 19 Dec 2026
-- Found in a red-team pass on the live project (vjnaaubbxpqlolvgtweo).
-- Run once in Supabase > SQL Editor. Safe to re-run.
--
-- 1) The accounting view was readable by any visitor: it is a view over orders + ledger,
--    granted to the anonymous role, and it was NOT set to respect row-level security, so it
--    ran with the owner's rights and skipped every rule that hides orders from visitors.
--    Proof before the fix: GET /rest/v1/accounting_monthly with only the public key returned
--    the monthly revenue and costs of the whole business.
alter view public.accounting_monthly set (security_invoker = true);
revoke all on public.accounting_monthly from anon;

-- 2) Visitors keep read-only access to stock. The write grants were unnecessary (RLS already
--    blocked them) and are removed so a future policy mistake cannot open the stock table.
revoke insert, update, delete, truncate, references, trigger on public.product_sizes from anon;

-- 3) Supabase grants EXECUTE on every new function to the anonymous role by default, and
--    "revoke ... from public" does not remove that separate grant (see CHANGES entry 30).
--    So every function stayed callable by a signed-out visitor: refund_order was even re-opened
--    to anon by sql/stock-by-size-4-refund-return.sql, and admin_tab_keys() returned the internal
--    admin tab list to anyone. Keep open only what the public pages actually call, plus the
--    helpers the row-level policies themselves call (without them the storefront cannot read
--    products or settings).
do $$
declare r record;
  keep text[] := array['place_order','track_order','check_discount','instapay_fee',
    'chat_open_state','chat_start','chat_send','chat_close','chat_survey','chat_rate','chat_claim',
    'track_ping','delivery_counts','count_sizing','claim_my_orders',
    'is_owner','my_role','is_staff','admin_tab_allowed','admin_tab_edit','norm_email','norm_phone'];
begin
  for r in select p.oid::regprocedure as sig, p.proname
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public'
  loop
    if not (r.proname = any(keep)) then
      execute format('revoke execute on function %s from anon', r.sig);
      execute format('revoke execute on function %s from public', r.sig);
    end if;
  end loop;
end $$;

-- 4) A function added tomorrow is not open to visitors by default either.
alter default privileges for role postgres in schema public revoke execute on functions from anon;

-- UNDO (puts the project back exactly as it was before this file):
--   alter view public.accounting_monthly set (security_invoker = false);
--   grant all on public.accounting_monthly to anon;
--   grant insert, update, delete, truncate, references, trigger on public.product_sizes to anon;
--   grant execute on all functions in schema public to anon;            -- re-opens every function
--   alter default privileges for role postgres in schema public grant execute on functions to anon;
