-- TELEGANT - undo for sql/book-roles.sql
begin;
do $$
declare r record; src text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public'
       and p.proname in ('book_post_ledger','book_post_order','book_post_refund','book_post_manual',
                         'book_opening','pay_approve','pay_mark_paid')
  loop
    src := pg_get_functiondef(r.oid);
    src := regexp_replace(src, 'book_acct\(''[a-z_]+'',''([0-9]+)''\)', 'book_account_id(''\1'')', 'g');
    execute src;
  end loop;
end $$;
drop function if exists public.book_role_list();
drop function if exists public.book_set_role(text,text);
drop function if exists public.book_acct(text,text);
drop table if exists public.book_roles;
commit;
