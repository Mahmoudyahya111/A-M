-- TELEGANT - his own account, and an opening balance that is honest about what it is.
-- Applied: no. Written 22 Dec 2026. Undo: sql/book-accounts-add-undo.sql
begin;

insert into public.book_accounts (code,name_en,name_ar,type,pot,is_system,sort)
values ('3000','Opening balances','الأرصدة الافتتاحية','equity',false,true,50)
on conflict (code) do nothing;

create or replace function public.book_add_account(p_code text, p_name_en text, p_name_ar text,
  p_type text, p_opening numeric default 0, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare aid bigint; jid bigint; eq bigint; pid text; op numeric := coalesce(p_opening,0);
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_code),'') = '' then raise exception 'An account needs a code'; end if;
  if coalesce(trim(p_name_en),'') = '' then raise exception 'An account needs a name'; end if;
  if p_type not in ('asset','liability','income','expense','equity') then
    raise exception 'The type has to be one of asset, liability, income, expense or equity';
  end if;
  if exists (select 1 from book_accounts where code = trim(p_code)) then
    raise exception 'The code % is already used by another account', trim(p_code);
  end if;

  insert into book_accounts (code,name_en,name_ar,type,pot,is_system,sort)
  values (trim(p_code), trim(p_name_en), nullif(trim(p_name_ar),''), p_type, p_type = 'asset', false, 90)
  returning id into aid;

  if op <> 0 then
    select id into eq from book_accounts where code = '3000';
    select to_char(current_date,'YYYY-MM') into pid;
    insert into book_journal (entry_date, period, memo, source, created_by)
    values (current_date, pid, coalesce(p_note, 'Opening balance: '||trim(p_name_en)), 'opening',
            coalesce(auth.jwt()->>'email','')) returning id into jid;
    if op > 0 then
      insert into book_lines (journal_id, account_id, debit, credit, memo) values
        (jid, aid, op, 0, 'Opening balance'),
        (jid, eq, 0, op, 'Opening balance');
    else
      insert into book_lines (journal_id, account_id, debit, credit, memo) values
        (jid, aid, 0, -op, 'Opening balance'),
        (jid, eq, -op, 0, 'Opening balance');
    end if;
  end if;

  return jsonb_build_object('account', trim(p_code), 'opening_entry', jid, 'opening', op);
end $$;

revoke execute on function public.book_add_account(text,text,text,text,numeric,text) from anon;
commit;
