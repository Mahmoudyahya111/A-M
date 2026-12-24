-- TELEGANT - post a source again after it has been fixed
-- Applied: no. Written 25 Dec 2026. Undo: sql/book-repost-undo.sql
--
-- book_post_order and book_post_ledger both refuse to post a source that already has a live
-- entry, so the screen's "post it again" did nothing. This reverses the live entry (never
-- deletes it) and posts the source again, which is the same pair of acts done by hand on
-- 25 Dec 2026 for the 19 items that could not be costed.

begin;

create or replace function public.book_repost(p_source text, p_id text) returns bigint
language plpgsql security definer set search_path = public as $$
declare j record; n int := 0;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if p_source not in ('order','ledger','refund') then
    raise exception 'book_repost works on an order, a ledger entry or a refund, not "%"', p_source;
  end if;
  for j in select id from public.book_journal
            where source = p_source and source_id = p_id and not void order by id loop
    perform public.book_reverse(j.id, 'Re-posted after the entry was fixed');
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Nothing live to re-post for % %', p_source, p_id; end if;
  if p_source = 'order' then return public.book_post_order(p_id::bigint); end if;
  if p_source = 'ledger' then return public.book_post_ledger(p_id::bigint); end if;
  return public.book_post_refund(p_id::bigint);
end $$;

revoke execute on function public.book_repost(text,text) from anon;
grant execute on function public.book_repost(text,text) to authenticated;

commit;
