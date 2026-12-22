-- TELEGANT - where each posting goes, in one place he can read and change.
-- Until now every posting named its account by code inside the database: cash always 1000, VAT on a
-- sale always 2100. That is why the account list could be read but not set: nothing read a choice.
-- A role is a named posting ("cash from a sale", "VAT on a purchase"); this table says which account
-- that role uses; the posting functions look the role up instead of naming a code. Changing a role
-- affects what posts NEXT. Entries already posted keep their account, because a journal line stores
-- an account, not a role.
-- Applied: no. Written 22 Dec 2026. Undo: sql/book-roles-undo.sql
begin;

create table if not exists public.book_roles (
  role        text primary key,
  code        text not null references public.book_accounts(code),
  note_en     text,
  note_ar     text,
  changed_at  timestamptz not null default now(),
  changed_by  text
);

insert into public.book_roles (role, code, note_en, note_ar) values
  ('cash_pot',     '1000', 'Where cash from a sale lands, and where cash paid out leaves from.', 'أين يدخل نقد البيع، ومن أين يخرج النقد المدفوع.'),
  ('instapay_pot', '1010', 'Where an InstaPay transfer lands.', 'أين يصل تحويل إنستاباي.'),
  ('bank_pot',     '1020', 'Where a bank transfer lands.', 'أين يصل التحويل البنكي.'),
  ('courier_pot',  '1030', 'Money still with the courier, not yet handed to you.', 'مال ما زال مع المندوب ولم يُسلَّم لك بعد.'),
  ('wallet_pot',   '1040', 'Where a mobile wallet payment lands.', 'أين يصل الدفع من المحفظة.'),
  ('stock',        '1100', 'What the shirts on the shelf cost you.', 'تكلفة القمصان الموجودة على الرف.'),
  ('receivables',  '1200', 'Money customers still owe.', 'مال ما زال على العملاء.'),
  ('advances',     '1250', 'Money you gave a worker before payday.', 'مال أعطيته لعامل قبل يوم المرتب.'),
  ('vat_out',      '2100', 'VAT you charged a customer and owe the tax office.', 'ضريبة حصّلتها من العميل وعليك تسليمها للمصلحة.'),
  ('vat_in',       '2110', 'VAT you paid a supplier and can claim back.', 'ضريبة دفعتها لمورد ويمكن استردادها.'),
  ('payroll_owed', '2200', 'Net pay earned in an approved month and not yet paid.', 'صافي مرتب شهر معتمد ولم يُصرف بعد.'),
  ('si_owed',      '2210', 'Insurance taken from a worker, owed to the authority.', 'تأمينات مخصومة من العامل وعليك تسليمها.'),
  ('sales',        '4000', 'What a sale earned, before VAT.', 'ما كسبه البيع قبل الضريبة.'),
  ('other_income', '4020', 'Money in that is not a sale.', 'مال داخل وليس بيعاً.'),
  ('cogs',         '5000', 'What the shirts in a delivered order cost you.', 'تكلفة القمصان في طلب مُسلَّم.'),
  ('wages',        '5100', 'Payroll months approved.', 'شهور المرتبات المعتمدة.'),
  ('employer_si',  '5110', 'The company share of insurance on payroll.', 'حصة الشركة في التأمينات على المرتبات.')
on conflict (role) do nothing;

create or replace function public.book_acct(p_role text, p_default text) returns bigint
language sql stable security definer set search_path = public as $$
  select id from book_accounts
   where code = coalesce((select code from book_roles where role = p_role), p_default)
   limit 1;
$$;

do $$
declare r record; src text; old text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public'
       and p.proname in ('book_post_ledger','book_post_order','book_post_refund','book_post_manual',
                         'book_opening','pay_approve','pay_mark_paid')
  loop
    old := pg_get_functiondef(r.oid);
    src := old;
    src := replace(src, 'book_account_id(''1000'')', 'book_acct(''cash_pot'',''1000'')');
    src := replace(src, 'book_account_id(''1010'')', 'book_acct(''instapay_pot'',''1010'')');
    src := replace(src, 'book_account_id(''1020'')', 'book_acct(''bank_pot'',''1020'')');
    src := replace(src, 'book_account_id(''1030'')', 'book_acct(''courier_pot'',''1030'')');
    src := replace(src, 'book_account_id(''1040'')', 'book_acct(''wallet_pot'',''1040'')');
    src := replace(src, 'book_account_id(''1100'')', 'book_acct(''stock'',''1100'')');
    src := replace(src, 'book_account_id(''1200'')', 'book_acct(''receivables'',''1200'')');
    src := replace(src, 'book_account_id(''1250'')', 'book_acct(''advances'',''1250'')');
    src := replace(src, 'book_account_id(''2100'')', 'book_acct(''vat_out'',''2100'')');
    src := replace(src, 'book_account_id(''2110'')', 'book_acct(''vat_in'',''2110'')');
    src := replace(src, 'book_account_id(''2200'')', 'book_acct(''payroll_owed'',''2200'')');
    src := replace(src, 'book_account_id(''2210'')', 'book_acct(''si_owed'',''2210'')');
    src := replace(src, 'book_account_id(''4000'')', 'book_acct(''sales'',''4000'')');
    src := replace(src, 'book_account_id(''4020'')', 'book_acct(''other_income'',''4020'')');
    src := replace(src, 'book_account_id(''5000'')', 'book_acct(''cogs'',''5000'')');
    src := replace(src, 'book_account_id(''5100'')', 'book_acct(''wages'',''5100'')');
    src := replace(src, 'book_account_id(''5110'')', 'book_acct(''employer_si'',''5110'')');
    if src <> old then execute src; end if;
  end loop;
end $$;

create or replace function public.book_set_role(p_role text, p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if not exists (select 1 from book_accounts where code = p_code and active) then
    raise exception 'There is no active account with the code %', p_code;
  end if;
  update book_roles set code = p_code, changed_at = now(), changed_by = coalesce(auth.jwt()->>'email','')
   where role = p_role;
  if not found then raise exception 'No such posting role: %', p_role; end if;
end $$;

create or replace function public.book_role_list() returns table(role text, code text, name_en text, name_ar text,
  type text, note_en text, note_ar text)
language sql stable security definer set search_path = public as $$
  select r.role, r.code, a.name_en, a.name_ar, a.type, r.note_en, r.note_ar
    from book_roles r join book_accounts a on a.code = r.code
   order by r.role;
$$;

revoke execute on function public.book_set_role(text,text) from anon;
commit;
