-- TELEGANT - books: one journal under everything
-- Applied: no. Written 22 Dec 2026. Undo: sql/books-core-undo.sql
--
-- What this adds, and nothing else:
--   1. book_accounts   the chart of accounts (fixed list, English and Arabic)
--   2. book_journal    one entry per thing that happened, with its source
--   3. book_lines      the debit and credit lines of that entry
--   4. book_periods    month open / closed
--   5. book_issues     the things that could not be posted properly, named
--   6. book_cat_map    the old free-text ledger categories mapped to accounts
--   7. two nullable columns on ledger (book_account, pot) so an entry can name
--      the account it belongs to and the pot it was paid from
--
-- The rules the database itself enforces:
--   - every journal balances to the piastre, checked at commit
--   - one source posts once (an order, a ledger entry, a payroll run)
--   - a closed month refuses new entries and refuses edits
--   - money is numeric(12,2), never float
--   - the journal is written only by the functions below; the browser can read it
--     and cannot write it
--
-- Posting model, so the numbers cannot double count:
--   a purchase (ledger kind 'purchase')    -> Dr Stock 1100 / Cr pot or supplier
--   an expense  (ledger kind 'expense')    -> Dr the expense account / Cr pot or supplier
--   other income                           -> Dr pot / Cr 4020
--   a delivered order                      -> Dr pot / Cr Sales + Delivery, Dr 4030 discount,
--                                             Dr 5000 COGS / Cr 1100 Stock
--   a refund                               -> Dr 4035 Refunds / Cr pot
--   a payroll run                          -> Dr 5100 Wages + 5110 Employer SI /
--                                             Cr 2200 net owed, 2210 SI owed, 2220 payroll tax owed
--   paying a run                           -> Dr 2200 / Cr pot
--   a transfer between pots                -> Dr destination / Cr source
--   a manual entry                         -> whatever he types, if it balances

-- ============================================================ 1. chart of accounts
create table if not exists public.book_accounts (
  id        serial primary key,
  code      text not null unique,
  name_en   text not null,
  name_ar   text not null,
  type      text not null check (type in ('asset','liability','equity','income','expense')),
  pot       boolean not null default false,   -- a pot money actually sits in
  is_system boolean not null default false,   -- posting writes here; cannot be renamed or hidden
  active    boolean not null default true,
  sort      int not null default 0
);

comment on table public.book_accounts is 'TELEGANT chart of accounts. is_system rows are written by the posting functions and cannot be changed.';
comment on column public.book_accounts.pot is 'True for the accounts money physically sits in (cash, InstaPay, bank, courier). Transfers move between these and are never income or expense.';

insert into public.book_accounts (code,name_en,name_ar,type,pot,is_system,sort) values
  ('1000','Cash in hand','النقدية بالخزنة','asset',true,true,10),
  ('1010','InstaPay wallet','محفظة إنستاباي','asset',true,true,11),
  ('1020','Bank account','الحساب البنكي','asset',true,true,12),
  ('1030','Cash with courier','نقدية مع المندوب','asset',true,true,13),
  ('1040','Mobile wallet','محفظة موبايل','asset',true,true,14),
  ('1100','Stock at cost','المخزون بالتكلفة','asset',false,true,20),
  ('1200','Money owed by customers','مستحق على العملاء','asset',false,true,21),
  ('1500','Fixed assets','أصول ثابتة','asset',false,false,30),
  ('2000','Suppliers owed','مستحق للموردين','liability',false,true,40),
  ('2100','VAT on sales','ضريبة القيمة المضافة على المبيعات','liability',false,true,41),
  ('2110','VAT on purchases','ضريبة القيمة المضافة على المشتريات','asset',false,true,42),
  ('2200','Payroll owed','مستحق المرتبات','liability',false,true,43),
  ('2210','Social insurance owed','مستحق التأمينات','liability',false,true,44),
  ('2220','Payroll tax owed','مستحق ضريبة المرتبات','liability',false,true,45),
  ('2300','Refunds owed to customers','مستحق رد للعملاء','liability',false,true,46),
  ('3000','Owner''s capital','رأس المال','equity',false,true,50),
  ('3100','Owner''s drawings','مسحوبات المالك','equity',false,true,51),
  ('3200','Retained profit','أرباح محتجزة','equity',false,true,52),
  ('4000','Sales','المبيعات','income',false,true,60),
  ('4010','Delivery charged to customers','مصاريف الشحن المحصلة','income',false,true,61),
  ('4020','Other income','إيرادات أخرى','income',false,true,62),
  ('4030','InstaPay fee discount given','خصم رسوم إنستاباي','income',false,true,63),
  ('4035','Refunds given','مبالغ مرتجعة للعملاء','income',false,true,64),
  ('5000','Cost of goods sold','تكلفة المبيعات','expense',false,true,70),
  ('5010','Delivery paid to courier','مصاريف الشحن المدفوعة','expense',false,true,71),
  ('5020','Payment and transfer fees','مصاريف الدفع والتحويل','expense',false,true,72),
  ('5100','Wages and salaries','الرواتب والأجور','expense',false,true,73),
  ('5110','Employer social insurance','حصة الشركة في التأمينات','expense',false,true,74),
  ('5200','Fabric','الأقمشة','expense',false,false,80),
  ('5210','Making (CMT)','المصنعية','expense',false,false,81),
  ('5220','Trims, labels and packaging','الإكسسوارات والتيكت والتغليف','expense',false,false,82),
  ('5300','Advertising','الإعلان','expense',false,false,83),
  ('5310','Samples and photography','العينات والتصوير','expense',false,false,84),
  ('5400','Transport and shipping in','الشحن والانتقالات','expense',false,false,85),
  ('5500','Rent and utilities','الإيجار والمرافق','expense',false,false,86),
  ('5600','Software and subscriptions','البرامج والاشتراكات','expense',false,false,87),
  ('5700','Bank and transfer charges','مصاريف بنكية','expense',false,false,88),
  ('5800','Returns written off','مرتجعات مشطوبة','expense',false,false,89),
  ('5900','Other expenses','مصاريف أخرى','expense',false,true,99)
on conflict (code) do nothing;

-- ============================================================ 2. periods
create table if not exists public.book_periods (
  period    text primary key check (period ~ '^[0-9]{4}-[0-9]{2}$'),
  status    text not null default 'open' check (status in ('open','closed')),
  closed_at timestamptz,
  closed_by text
);

-- ============================================================ 3. journal
create table if not exists public.book_journal (
  id          bigint generated always as identity primary key,
  entry_date  date not null,
  period      text not null,
  memo        text,
  memo_ar     text,
  source      text not null check (source in ('order','refund','ledger','payroll','payroll_paid','manual','opening','transfer','reversal')),
  source_id   text,
  created_at  timestamptz not null default now(),
  created_by  text,
  reverses    bigint references public.book_journal(id),
  reversed_by bigint references public.book_journal(id),
  void        boolean not null default false
);

comment on table public.book_journal is 'TELEGANT one journal. Every money event is one entry here, tagged with where it came from. Written only by the book_post_* functions.';

-- one source posts once; a second press or a re-render cannot double post
create unique index if not exists book_journal_source_once
  on public.book_journal(source, source_id) where source_id is not null and not void;

create index if not exists book_journal_date on public.book_journal(entry_date);

create table if not exists public.book_lines (
  id         bigint generated always as identity primary key,
  journal_id bigint not null references public.book_journal(id) on delete cascade,
  account_id int not null references public.book_accounts(id),
  debit      numeric(12,2) not null default 0 check (debit >= 0),
  credit     numeric(12,2) not null default 0 check (credit >= 0),
  memo       text,
  partner    text,
  check (not (debit > 0 and credit > 0)),
  check (debit > 0 or credit > 0)
);

create index if not exists book_lines_journal on public.book_lines(journal_id);
create index if not exists book_lines_account on public.book_lines(account_id);

-- ============================================================ 4. things that could not post cleanly
create table if not exists public.book_issues (
  id         bigint generated always as identity primary key,
  journal_id bigint references public.book_journal(id) on delete cascade,
  source     text,
  source_id  text,
  kind       text not null,          -- 'no_unit_cost' | 'no_account' | 'unmapped_category' | 'no_pot'
  detail     text,
  amount     numeric(12,2),
  created_at timestamptz not null default now(),
  resolved   boolean not null default false
);

-- ============================================================ 5. old categories -> accounts
create table if not exists public.book_cat_map (
  cat  text primary key,
  code text not null
);

insert into public.book_cat_map (cat,code) values
  ('fabric','5200'),('قماش','5200'),('اقمشة','5200'),('أقمشة','5200'),
  ('making','5210'),('cmt','5210'),('مصنعية','5210'),('factory','5210'),
  ('trims','5220'),('labels','5220'),('packaging','5220'),('اكسسوارات','5220'),
  ('ads','5300'),('advertising','5300'),('اعلان','5300'),('إعلان','5300'),('marketing','5300'),
  ('samples','5310'),('photography','5310'),('تصوير','5310'),('عينات','5310'),
  ('shipping','5400'),('delivery','5400'),('transport','5400'),('شحن','5400'),
  ('rent','5500'),('utilities','5500'),('ايجار','5500'),('إيجار','5500'),
  ('software','5600'),('subscriptions','5600'),('برامج','5600'),
  ('bank','5700'),('fees','5700'),('بنك','5700'),
  ('returns','5800'),('مرتجعات','5800')
on conflict (cat) do nothing;

-- ============================================================ 6. two nullable columns on ledger
alter table public.ledger add column if not exists book_account text;
alter table public.ledger add column if not exists pot text;

comment on column public.ledger.book_account is 'Optional account code the entry posts to. Empty = worked out from kind and category by book_map_account.';
comment on column public.ledger.pot is 'Which pot paid it (1000 cash, 1010 InstaPay, 1020 bank, 1030 courier). Empty = 1000, or 2000 suppliers owed when owed_to_supplier is true.';
alter table public.ledger add column if not exists owed_to_supplier boolean not null default false;

-- ============================================================ 7. settings and helpers
-- vat_from: the day the store was registered for VAT, or empty while it is not
-- vat_rate: 14 in Egypt
-- start: the day the books begin; before it nothing is posted
insert into public.site_settings (key, value)
values ('books_cfg', jsonb_build_object('vat_from', null, 'vat_rate', 14, 'start', null))
on conflict (key) do nothing;

create or replace function public.book_cfg() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select value from site_settings where key = 'books_cfg'), '{}'::jsonb)
$$;

-- VAT registration is a date. Before it there is no VAT anywhere: purchases go in at full cost,
-- sales carry no output tax. From it, everything downstream counts it, on the date of the
-- document and not on the day the switch was flipped, so entering a later registration date
-- still produces the right history.
create or replace function public.book_vat_from() returns date
language sql stable security definer set search_path = public as $$
  select nullif(book_cfg()->>'vat_from','')::date
$$;

create or replace function public.book_vat_on(p_date date) returns boolean
language sql stable security definer set search_path = public as $$
  select case when coalesce(book_cfg()->>'vat_from','') = '' then false
              else p_date >= (book_cfg()->>'vat_from')::date end
$$;

create or replace function public.book_vat_rate() returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((book_cfg()->>'vat_rate')::numeric, 14)
$$;

create or replace function public.book_account_id(p_code text) returns int
language sql stable security definer set search_path = public as $$
  select id from book_accounts where code = p_code
$$;

-- The account an entry posts to: what he chose, else the category map, else Other.
create or replace function public.book_map_account(p_kind text, p_cat text) returns int
language plpgsql stable security definer set search_path = public as $$
declare c text; a int;
begin
  if p_kind = 'purchase' then
    select id into a from book_accounts where code = '1100';   -- a purchase buys stock
    return a;
  end if;
  if p_kind = 'other_income' then
    select id into a from book_accounts where code = '4020';
    return a;
  end if;
  select code into c from book_cat_map where lower(trim(cat)) = lower(trim(coalesce(p_cat,'')));
  if c is not null then
    select id into a from book_accounts where code = c;
    if a is not null then return a; end if;
  end if;
  select id into a from book_accounts where code = '5900';
  return a;
end $$;

create or replace function public.book_cat_mapped(p_cat text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from book_cat_map where lower(trim(cat)) = lower(trim(coalesce(p_cat,''))))
$$;

-- ============================================================ 8. guards
create or replace function public.book_fill_period() returns trigger
language plpgsql as $$
begin
  new.period := to_char(new.entry_date, 'YYYY-MM');
  return new;
end $$;

create or replace function public.book_guard_period() returns trigger
language plpgsql as $$
declare st text; p text; st_date date;
begin
  p := coalesce(new.period, to_char(new.entry_date,'YYYY-MM'));
  st_date := nullif(book_cfg()->>'start','')::date;
  if st_date is not null and new.entry_date < st_date then
    raise exception 'The books start on %. Nothing can be dated before that.', st_date;
  end if;
  select status into st from book_periods where period = p;
  if st = 'closed' then
    raise exception 'Period % is closed. Reopen it first, or correct it with a reversal in an open month.', p;
  end if;
  return new;
end $$;

create or replace function public.book_guard_line_period() returns trigger
language plpgsql as $$
declare st text; p text;
begin
  select j.period into p from book_journal j where j.id = coalesce(new.journal_id, old.journal_id);
  select status into st from book_periods where period = p;
  if st = 'closed' then
    raise exception 'Period % is closed; its lines cannot change.', p;
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.book_check_balance() returns trigger
language plpgsql as $$
declare d numeric(14,2); c numeric(14,2);
begin
  select coalesce(sum(debit),0), coalesce(sum(credit),0) into d, c
    from book_lines where journal_id = new.journal_id;
  if d <> c then
    raise exception 'Journal % does not balance: debit % credit %', new.journal_id, d, c;
  end if;
  return null;
end $$;

drop trigger if exists book_journal_fill_period on public.book_journal;
create trigger book_journal_fill_period before insert or update of entry_date on public.book_journal
  for each row execute function public.book_fill_period();

drop trigger if exists book_journal_period_guard on public.book_journal;
create trigger book_journal_period_guard before insert or update on public.book_journal
  for each row execute function public.book_guard_period();

drop trigger if exists book_lines_period_guard on public.book_lines;
create trigger book_lines_period_guard before insert or update or delete on public.book_lines
  for each row execute function public.book_guard_line_period();

drop trigger if exists book_lines_balanced on public.book_lines;
create constraint trigger book_lines_balanced after insert or update on public.book_lines
  deferrable initially deferred for each row execute function public.book_check_balance();

-- ============================================================ 9. posting: a ledger entry
create or replace function public.book_post_ledger(p_id bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  e record; jid bigint;
  acc int; pot int; vat_rate numeric := book_vat_rate();
  vat_on boolean;
  amt numeric(12,2); net numeric(12,2); vatamt numeric(12,2) := 0; code text;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into e from ledger where id = p_id;
  if e is null then raise exception 'No ledger entry %', p_id; end if;
  if exists (select 1 from book_journal where source='ledger' and source_id = p_id::text and not void) then
    return null;   -- already posted
  end if;

  amt := round(coalesce(e.amount,0)::numeric, 2);
  if amt <= 0 then raise exception 'Entry % has no amount', p_id; end if;
  vat_on := book_vat_on(coalesce(e.entry_date, current_date));

  -- where it came from
  if e.owed_to_supplier then
    pot := book_account_id('2000');
  elsif coalesce(e.pot,'') <> '' then
    pot := book_account_id(e.pot);
  else
    pot := book_account_id('1000');
  end if;
  if pot is null then
    raise exception 'Entry % names pot "%" which is not an account', p_id, e.pot;
  end if;

  -- where it went
  if coalesce(e.book_account,'') <> '' then
    acc := book_account_id(e.book_account);
    if acc is null then raise exception 'Entry % names account "%" which does not exist', p_id, e.book_account; end if;
  else
    acc := book_map_account(e.kind, e.category);
  end if;

  insert into book_journal (entry_date, period, memo, source, source_id, created_by)
  values (coalesce(e.entry_date, current_date), to_char(coalesce(e.entry_date,current_date),'YYYY-MM'),
          coalesce(nullif(e.description,''), e.kind || coalesce(' · '||e.category,'')) ,
          'ledger', p_id::text, coalesce(auth.jwt()->>'email',''))
  returning id into jid;

  if e.kind = 'other_income' then
    insert into book_lines (journal_id, account_id, debit, credit, memo, partner) values
      (jid, pot, amt, 0, e.description, e.supplier),
      (jid, acc, 0, amt, e.description, e.supplier);
  else
    -- VAT: only on a purchase marked "invoice on file", only when the store is registered
    if e.kind = 'purchase' and vat_on and coalesce(e.invoice_state,'') = 'have' then
      vatamt := round(amt * vat_rate / (100 + vat_rate), 2);
    end if;
    net := amt - vatamt;
    insert into book_lines (journal_id, account_id, debit, credit, memo, partner) values
      (jid, acc, net, 0, e.description, e.supplier);
    if vatamt > 0 then
      insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
      values (jid, book_account_id('2110'), vatamt, 0, 'VAT on this purchase', e.supplier);
    end if;
    insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
    values (jid, pot, 0, amt, e.description, e.supplier);
  end if;

  -- say so when a category had to fall back to Other expenses
  if e.kind = 'expense' and coalesce(e.book_account,'') = '' and not book_cat_mapped(e.category) then
    insert into book_issues (journal_id, source, source_id, kind, detail, amount)
    values (jid, 'ledger', p_id::text, 'unmapped_category', coalesce(e.category,'(no category)'), amt);
  end if;

  return jid;
end $$;

-- ============================================================ 10. posting: a delivered order
create or replace function public.book_post_order(p_id bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  o record; jid bigint; costs jsonb;
  goods numeric(12,2); ship numeric(12,2); disc numeric(12,2); cash numeric(12,2);
  vat numeric(12,2) := 0; net_goods numeric(12,2); net_ship numeric(12,2);
  pot int; it jsonb; qty numeric; pid bigint; pname text; unit numeric; cogs numeric := 0;
  missing text := '';
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into o from orders where id = p_id;
  if o is null then raise exception 'No order %', p_id; end if;
  if o.status <> 'delivered' then raise exception 'Order % is not delivered', o.order_number; end if;
  if exists (select 1 from book_journal where source='order' and source_id = p_id::text and not void) then
    return null;
  end if;

  select value into costs from site_settings where key = 'erp_costs';
  costs := coalesce(costs, '{}'::jsonb);

  ship := round(coalesce(o.delivery_fee,0)::numeric, 2);
  cash := round(coalesce(o.total,0)::numeric, 2);
  disc := round(coalesce(o.instapay_fee_discount,0)::numeric, 2);
  goods := cash + disc - ship;      -- what the shirts were worth before the fee discount

  pot := case when o.payment_method = 'cod' then book_account_id('1000') else book_account_id('1010') end;

  insert into book_journal (entry_date, period, memo, source, source_id, created_by)
  values (coalesce(o.delivered_at, o.created_at)::date,
          to_char(coalesce(o.delivered_at, o.created_at),'YYYY-MM'),
          'Order '||o.order_number||coalesce(' · '||o.customer_name,''),
          'order', p_id::text, coalesce(auth.jwt()->>'email',''))
  returning id into jid;

  if cash > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
    values (jid, pot, cash, 0, 'Order '||o.order_number, o.customer_name);
  end if;
  /* From the day the store is registered, the price the customer paid carries VAT: revenue is
     recorded net of it and the tax becomes a liability. Before that day the whole amount is
     revenue, exactly as it was. */
  if book_vat_on(coalesce(o.delivered_at, o.created_at)::date) then
    vat := round((goods + ship) - (goods + ship) / (1 + book_vat_rate() / 100), 2);
    if vat > 0 then
      net_goods := round(goods - goods * vat / nullif(goods + ship, 0), 2);
      net_ship := round(ship - ship * vat / nullif(goods + ship, 0), 2);
      if net_goods > 0 then
        insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
        values (jid, book_account_id('4000'), 0, net_goods, 'Goods, net of VAT', o.customer_name);
      end if;
      if net_ship > 0 then
        insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
        values (jid, book_account_id('4010'), 0, net_ship, 'Delivery, net of VAT', o.customer_name);
      end if;
      insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
      values (jid, book_account_id('2100'), 0, vat, 'VAT on this sale', o.customer_name);
    end if;
  else
    if goods > 0 then
      insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
      values (jid, book_account_id('4000'), 0, goods, 'Goods', o.customer_name);
    end if;
    if ship > 0 then
      insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
      values (jid, book_account_id('4010'), 0, ship, 'Delivery charged', o.customer_name);
    end if;
  end if;
  if disc > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
    values (jid, book_account_id('4030'), disc, 0, 'InstaPay fee we covered', o.customer_name);
  end if;

  -- stock out at the unit cost the ERP holds; anything without a cost is named, never posted as zero
  for it in select * from jsonb_array_elements(coalesce(o.items,'[]'::jsonb)) loop
    qty := coalesce((it->>'qty')::numeric, 1);
    pid := null;
    select id, name_en into pid, pname from products
      where lower(trim(name_en)) = lower(trim(coalesce(it->>'name',''))) limit 1;
    if pid is null then
      select id, name_en into pid, pname from products
        where lower(trim(coalesce(name_ar,''))) = lower(trim(coalesce(it->>'name',''))) limit 1;
    end if;
    unit := 0;
    if pid is not null then
      unit := coalesce((costs->(pid::text)->>'c')::numeric, 0);
    end if;
    if unit > 0 then
      cogs := cogs + qty * unit;
    else
      missing := missing || case when missing = '' then '' else ', ' end
                 || coalesce(pname, it->>'name', 'item') || ' ×' || qty::text;
    end if;
  end loop;

  if cogs > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
    values (jid, book_account_id('5000'), cogs, 0, 'Cost of the shirts in this order', o.customer_name),
           (jid, book_account_id('1100'), 0, cogs, 'Stock out', o.customer_name);
  end if;
  if missing <> '' then
    insert into book_issues (journal_id, source, source_id, kind, detail, amount)
    values (jid, 'order', p_id::text, 'no_unit_cost',
            'Order '||o.order_number||': no unit cost set for '||missing||', so its cost is not in the books yet', null);
  end if;

  return jid;
end $$;

-- ============================================================ 11. posting: a refund
create or replace function public.book_post_refund(p_id bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare o record; jid bigint; amt numeric(12,2); pot int;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into o from orders where id = p_id;
  if o is null then raise exception 'No order %', p_id; end if;
  if coalesce(o.refund_status,'') <> 'refunded' then raise exception 'Order % has no refund', o.order_number; end if;
  if exists (select 1 from book_journal where source='refund' and source_id = p_id::text and not void) then
    return null;
  end if;
  amt := round(coalesce(o.refund_amount,0)::numeric, 2);
  if amt <= 0 then raise exception 'Order % has no refund amount', o.order_number; end if;
  pot := case when o.payment_method = 'cod' then book_account_id('1000') else book_account_id('1010') end;

  insert into book_journal (entry_date, period, memo, source, source_id, created_by)
  values (coalesce(o.refunded_at, now())::date, to_char(coalesce(o.refunded_at, now()),'YYYY-MM'),
          'Refund on '||o.order_number||coalesce(' · '||o.refund_reason,''), 'refund', p_id::text,
          coalesce(auth.jwt()->>'email',''))
  returning id into jid;

  insert into book_lines (journal_id, account_id, debit, credit, memo, partner) values
    (jid, book_account_id('4035'), amt, 0, 'Refund', o.customer_name),
    (jid, pot, 0, amt, 'Refund paid back', o.customer_name);
  return jid;
end $$;

-- ============================================================ 12. posting: a transfer between pots
create or replace function public.book_post_transfer(p_date date, p_from text, p_to text, p_amount numeric, p_memo text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare jid bigint; a int; b int; amt numeric(12,2) := round(p_amount,2);
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if amt <= 0 then raise exception 'A transfer needs an amount'; end if;
  a := book_account_id(p_from); b := book_account_id(p_to);
  if a is null or b is null then raise exception 'Unknown pot in this transfer'; end if;
  if a = b then raise exception 'A transfer needs two different pots'; end if;
  insert into book_journal (entry_date, period, memo, source, created_by)
  values (p_date, to_char(p_date,'YYYY-MM'), coalesce(p_memo,'Transfer'), 'transfer', coalesce(auth.jwt()->>'email',''))
  returning id into jid;
  insert into book_lines (journal_id, account_id, debit, credit, memo) values
    (jid, b, amt, 0, 'Transfer in'), (jid, a, 0, amt, 'Transfer out');
  return jid;
end $$;

-- ============================================================ 13. posting: a manual journal
-- p_lines: [{"account":"5100","debit":100,"credit":0,"memo":"...","partner":"..."}, ...]
create or replace function public.book_post_manual(p_date date, p_memo text, p_lines jsonb, p_memo_ar text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare jid bigint; l jsonb; acc int; d numeric(12,2); c numeric(12,2); td numeric(12,2) := 0; tc numeric(12,2) := 0;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if p_lines is null or jsonb_array_length(p_lines) < 2 then raise exception 'A journal entry needs at least two lines'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    d := round(coalesce((l->>'debit')::numeric,0),2);
    c := round(coalesce((l->>'credit')::numeric,0),2);
    if d < 0 or c < 0 then raise exception 'An amount cannot be negative'; end if;
    if d > 0 and c > 0 then raise exception 'A line is either a debit or a credit, not both'; end if;
    if d = 0 and c = 0 then raise exception 'A line with no amount is not a line'; end if;
    td := td + d; tc := tc + c;
  end loop;
  if td <> tc then raise exception 'This entry does not balance: debit % credit %', td, tc; end if;
  if td = 0 then raise exception 'This entry has no amount'; end if;

  insert into book_journal (entry_date, period, memo, memo_ar, source, created_by)
  values (p_date, to_char(p_date,'YYYY-MM'), p_memo, p_memo_ar, 'manual', coalesce(auth.jwt()->>'email',''))
  returning id into jid;

  for l in select * from jsonb_array_elements(p_lines) loop
    acc := book_account_id(l->>'account');
    if acc is null then raise exception 'Account "%" does not exist', l->>'account'; end if;
    insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
    values (jid, acc, round(coalesce((l->>'debit')::numeric,0),2), round(coalesce((l->>'credit')::numeric,0),2),
            nullif(l->>'memo',''), nullif(l->>'partner',''));
  end loop;
  return jid;
end $$;

-- ============================================================ 14. reverse an entry (never delete)
create or replace function public.book_reverse(p_journal bigint, p_memo text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare j record; jid bigint;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into j from book_journal where id = p_journal;
  if j is null then raise exception 'No journal %', p_journal; end if;
  if j.void then raise exception 'That entry is already reversed'; end if;
  if j.reversed_by is not null then raise exception 'That entry is already reversed'; end if;

  insert into book_journal (entry_date, period, memo, source, created_by, reverses)
  values (current_date, to_char(current_date,'YYYY-MM'), coalesce(p_memo, 'Reversal of #'||p_journal), 'reversal',
          coalesce(auth.jwt()->>'email',''), p_journal)
  returning id into jid;

  insert into book_lines (journal_id, account_id, debit, credit, memo, partner)
  select jid, account_id, credit, debit, 'Reversal: '||coalesce(memo,''), partner from book_lines where journal_id = p_journal;

  update book_journal set void = true, reversed_by = jid where id = p_journal;
  return jid;
end $$;

-- ============================================================ 15. post everything that is waiting
create or replace function public.book_post_pending() returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_o int := 0; n_r int := 0; n_l int := 0; r record;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  for r in select id from ledger l
           where not exists (select 1 from book_journal j where j.source='ledger' and j.source_id = l.id::text and not j.void)
           order by entry_date loop
    perform book_post_ledger(r.id); n_l := n_l + 1;
  end loop;
  for r in select id from orders o
           where o.status='delivered' and o.deleted_at is null
             and not exists (select 1 from book_journal j where j.source='order' and j.source_id = o.id::text and not j.void)
           order by coalesce(delivered_at, created_at) loop
    perform book_post_order(r.id); n_o := n_o + 1;
  end loop;
  for r in select id from orders o
           where o.refund_status='refunded' and coalesce(o.refund_amount,0) > 0
             and not exists (select 1 from book_journal j where j.source='refund' and j.source_id = o.id::text and not j.void)
           order by refunded_at loop
    perform book_post_refund(r.id); n_r := n_r + 1;
  end loop;
  return jsonb_build_object('ledger', n_l, 'orders', n_o, 'refunds', n_r);
end $$;

-- ============================================================ 15b. the day the books start
-- Nothing is booked before this date. It is his action, taken when he is ready, and it is
-- recorded with the date it was taken. Everything the app recorded before it is brought in
-- as opening balances he sees and confirms first.

create or replace function public.book_opening_proposal(p_date date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  cash numeric(12,2); spent numeric(12,2); other numeric(12,2); stock numeric(12,2);
  owed numeric(12,2); costs jsonb; p record; unit numeric;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;

  -- money that came in on delivered orders, less what went out on purchases and expenses
  select coalesce(sum(total),0) into cash from orders
    where status='delivered' and deleted_at is null and coalesce(delivered_at,created_at)::date < p_date;
  select coalesce(sum(amount),0) into spent from ledger
    where kind in ('purchase','expense') and entry_date < p_date;
  select coalesce(sum(amount),0) into other from ledger
    where kind='other_income' and entry_date < p_date;
  select coalesce(sum(amount),0) into owed from ledger
    where kind in ('purchase','expense') and owed_to_supplier and entry_date < p_date;
  cash := cash - spent + other;

  -- stock on the shelf, at the unit cost the ERP holds
  select value into costs from site_settings where key='erp_costs';
  costs := coalesce(costs,'{}'::jsonb);
  stock := 0;
  for p in select id, stock from products where not archived and coalesce(stock,0) > 0 loop
    unit := coalesce((costs->(p.id::text)->>'c')::numeric, 0);
    stock := stock + p.stock * unit;
  end loop;

  return jsonb_build_object(
    'date', p_date,
    'cash', cash, 'stock', stock, 'suppliers_owed', owed,
    'capital', cash + stock - owed,
    'lines', jsonb_build_array(
      jsonb_build_object('account','1000','debit',greatest(cash,0),'credit',greatest(-cash,0),'memo','Opening cash'),
      jsonb_build_object('account','1100','debit',stock,'credit',0,'memo','Opening stock at cost'),
      jsonb_build_object('account','2000','debit',0,'credit',owed,'memo','Opening suppliers owed'),
      jsonb_build_object('account','3000','debit',greatest(owed - cash - stock,0),'credit',greatest(cash + stock - owed,0),'memo','Opening capital')
    ));
end $$;

create or replace function public.book_set_start(p_date date, p_lines jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cfg jsonb; jid bigint;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if p_date is null then raise exception 'Pick the day the books start'; end if;
  cfg := book_cfg();
  if coalesce(cfg->>'start','') <> '' and exists (select 1 from book_journal where entry_date >= (cfg->>'start')::date) then
    raise exception 'The books already start on % and entries exist after it. Do not move the start.', cfg->>'start';
  end if;

  update site_settings set value = coalesce(value,'{}'::jsonb) || jsonb_build_object('start', p_date) where key = 'books_cfg';
  if not found then
    insert into site_settings(key,value) values ('books_cfg', jsonb_build_object('vat_from',null,'vat_rate',14,'start',p_date));
  end if;

  if p_lines is not null and jsonb_array_length(p_lines) > 0 then
    jid := book_post_manual(p_date, 'Opening balances · the books start here', p_lines, 'أرصدة افتتاحية · بداية الدفاتر');
  end if;
  return jsonb_build_object('start', p_date, 'journal', jid);
end $$;

revoke execute on function public.book_set_start(date,jsonb) from anon;

-- ============================================================ 16. periods
create or replace function public.book_close_period(p_period text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if p_period !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'A period looks like 2027-01'; end if;
  if coalesce(book_cfg()->>'start','') = '' then raise exception 'Set the day the books start before closing a month.'; end if;
  if p_period < left(book_cfg()->>'start',7) then raise exception 'The books start on %, so % cannot be closed.', book_cfg()->>'start', p_period; end if;
  insert into book_periods(period,status,closed_at,closed_by) values (p_period,'closed',now(),coalesce(auth.jwt()->>'email',''))
  on conflict (period) do update set status='closed', closed_at=now(), closed_by=excluded.closed_by;
end $$;

create or replace function public.book_reopen_period(p_period text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  insert into book_periods(period,status,closed_at,closed_by) values (p_period,'open',null,null)
  on conflict (period) do update set status='open', closed_at=null, closed_by=null;
end $$;

-- ============================================================ 17. reports
create or replace function public.book_trial_balance(p_from date, p_to date)
returns table(code text, name_en text, name_ar text, type text, debit numeric, credit numeric, balance numeric)
language sql stable security definer set search_path = public as $$
  select a.code, a.name_en, a.name_ar, a.type,
         coalesce(s.d,0), coalesce(s.c,0), coalesce(s.d,0) - coalesce(s.c,0)
  from book_accounts a
  left join (
    select l.account_id, sum(l.debit) d, sum(l.credit) c
    from book_lines l join book_journal j on j.id = l.journal_id
    where j.entry_date between p_from and p_to and not j.void
    group by l.account_id
  ) s on s.account_id = a.id
  where a.active
  order by a.code
$$;

-- Profit and loss for a range. Sign convention: income is credit-positive, expense debit-positive.
create or replace function public.book_pnl(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare inc jsonb; cogs numeric := 0; wages numeric := 0; si_er numeric := 0; opex jsonb; rev numeric := 0; ex numeric := 0;
begin
  select coalesce(jsonb_agg(x order by x->>'code'), '[]'::jsonb) into inc from (
    select jsonb_build_object('code',a.code,'name_en',a.name_en,'name_ar',a.name_ar,
             'amount', coalesce(sum(l.credit - l.debit),0)) x
    from book_accounts a
    join book_lines l on l.account_id = a.id
    join book_journal j on j.id = l.journal_id
    where a.type = 'income' and j.entry_date between p_from and p_to and not j.void
    group by a.code,a.name_en,a.name_ar
  ) q;

  select coalesce(sum(l.debit - l.credit),0) into cogs from book_lines l
    join book_accounts a on a.id = l.account_id join book_journal j on j.id = l.journal_id
    where a.code = '5000' and j.entry_date between p_from and p_to and not j.void;
  select coalesce(sum(l.debit - l.credit),0) into wages from book_lines l
    join book_accounts a on a.id = l.account_id join book_journal j on j.id = l.journal_id
    where a.code = '5100' and j.entry_date between p_from and p_to and not j.void;
  select coalesce(sum(l.debit - l.credit),0) into si_er from book_lines l
    join book_accounts a on a.id = l.account_id join book_journal j on j.id = l.journal_id
    where a.code = '5110' and j.entry_date between p_from and p_to and not j.void;

  select coalesce(jsonb_agg(x order by x->>'code'), '[]'::jsonb) into opex from (
    select jsonb_build_object('code',a.code,'name_en',a.name_en,'name_ar',a.name_ar,
             'amount', coalesce(sum(l.debit - l.credit),0)) x
    from book_accounts a
    join book_lines l on l.account_id = a.id
    join book_journal j on j.id = l.journal_id
    where a.type = 'expense' and a.code not in ('5000','5100','5110')
      and j.entry_date between p_from and p_to and not j.void
    group by a.code,a.name_en,a.name_ar
  ) q;

  select coalesce(sum((v->>'amount')::numeric),0) into rev from jsonb_array_elements(inc) v;
  select coalesce(sum((v->>'amount')::numeric),0) into ex from jsonb_array_elements(opex) v;

  return jsonb_build_object(
    'from', p_from, 'to', p_to,
    'income', inc, 'revenue', rev,
    'cogs', cogs, 'gross_profit', rev - cogs,
    'wages', wages, 'employer_si', si_er, 'expenses', opex, 'expenses_total', ex,
    'net_profit', rev - cogs - wages - si_er - ex);
end $$;

create or replace function public.book_balance_sheet(p_at date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare assets jsonb; liab jsonb; eq jsonb; ta numeric; tl numeric; te numeric;
begin
  select coalesce(jsonb_agg(x order by x->>'code'),'[]'::jsonb) into assets from (
    select jsonb_build_object('code',a.code,'name_en',a.name_en,'name_ar',a.name_ar,'pot',a.pot,
             'amount', coalesce(sum(l.debit - l.credit),0)) x
    from book_accounts a left join book_lines l on l.account_id = a.id
    left join book_journal j on j.id = l.journal_id and j.entry_date <= p_at and not j.void
    where a.type = 'asset' and (j.id is not null or l.id is null)
    group by a.code,a.name_en,a.name_ar,a.pot
  ) q;
  select coalesce(jsonb_agg(x order by x->>'code'),'[]'::jsonb) into liab from (
    select jsonb_build_object('code',a.code,'name_en',a.name_en,'name_ar',a.name_ar,
             'amount', coalesce(sum(l.credit - l.debit),0)) x
    from book_accounts a left join book_lines l on l.account_id = a.id
    left join book_journal j on j.id = l.journal_id and j.entry_date <= p_at and not j.void
    where a.type = 'liability' and (j.id is not null or l.id is null)
    group by a.code,a.name_en,a.name_ar
  ) q;
  select coalesce(jsonb_agg(x order by x->>'code'),'[]'::jsonb) into eq from (
    select jsonb_build_object('code',a.code,'name_en',a.name_en,'name_ar',a.name_ar,
             'amount', coalesce(sum(l.credit - l.debit),0)) x
    from book_accounts a left join book_lines l on l.account_id = a.id
    left join book_journal j on j.id = l.journal_id and j.entry_date <= p_at and not j.void
    where a.type = 'equity' and (j.id is not null or l.id is null)
    group by a.code,a.name_en,a.name_ar
  ) q;

  -- profit earned up to the date belongs to equity whether or not it was drawn
  select coalesce(sum(l.credit - l.debit),0) into ta from book_lines l join book_accounts a on a.id = l.account_id
    join book_journal j on j.id = l.journal_id where a.type = 'income' and j.entry_date <= p_at and not j.void;
  select coalesce(sum(l.debit - l.credit),0) into tl from book_lines l join book_accounts a on a.id = l.account_id
    join book_journal j on j.id = l.journal_id where a.type = 'expense' and j.entry_date <= p_at and not j.void;

  select coalesce(sum((v->>'amount')::numeric),0) into te from jsonb_array_elements(assets) v;
  te := te - (select coalesce(sum((v->>'amount')::numeric),0) from jsonb_array_elements(liab) v);

  return jsonb_build_object(
    'at', p_at, 'assets', assets,
    'assets_total', (select coalesce(sum((v->>'amount')::numeric),0) from jsonb_array_elements(assets) v),
    'liabilities', liab,
    'liabilities_total', (select coalesce(sum((v->>'amount')::numeric),0) from jsonb_array_elements(liab) v),
    'equity', eq,
    'profit_to_date', ta - tl,
    'equity_total', (select coalesce(sum((v->>'amount')::numeric),0) from jsonb_array_elements(eq) v) + (ta - tl),
    'difference', (select coalesce(sum((v->>'amount')::numeric),0) from jsonb_array_elements(assets) v)
                - (select coalesce(sum((v->>'amount')::numeric),0) from jsonb_array_elements(liab) v)
                - ((select coalesce(sum((v->>'amount')::numeric),0) from jsonb_array_elements(eq) v) + (ta - tl)));
end $$;

create or replace function public.book_gl(p_account int, p_from date, p_to date)
returns table(entry_date date, journal_id bigint, source text, memo text, partner text, debit numeric, credit numeric, running numeric)
language sql stable security definer set search_path = public as $$
  select j.entry_date, j.id, j.source, coalesce(l.memo, j.memo), l.partner, l.debit, l.credit,
         sum(l.debit - l.credit) over (order by j.entry_date, j.id, l.id)
  from book_lines l join book_journal j on j.id = l.journal_id
  where l.account_id = p_account and j.entry_date between p_from and p_to and not j.void
  order by j.entry_date, j.id, l.id
$$;

create or replace function public.book_vat(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare out_vat numeric; in_vat numeric;
begin
  select coalesce(sum(l.credit - l.debit),0) into out_vat from book_lines l
    join book_accounts a on a.id = l.account_id join book_journal j on j.id = l.journal_id
    where a.code = '2100' and j.entry_date between p_from and p_to and not j.void;
  select coalesce(sum(l.debit - l.credit),0) into in_vat from book_lines l
    join book_accounts a on a.id = l.account_id join book_journal j on j.id = l.journal_id
    where a.code = '2110' and j.entry_date between p_from and p_to and not j.void;
  return jsonb_build_object('from',p_from,'to',p_to,'output',out_vat,'input',in_vat,'net',out_vat - in_vat);
end $$;

-- What is waiting, and what could not post cleanly.
create or replace function public.book_pending() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ledger', (select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'date',l.entry_date,'kind',l.kind,
                 'category',l.category,'amount',l.amount)),'[]'::jsonb)
               from ledger l where not exists (select 1 from book_journal j
                 where j.source='ledger' and j.source_id = l.id::text and not j.void)),
    'orders', (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'number',o.order_number,
                 'date',coalesce(o.delivered_at,o.created_at)::date,'total',o.total)),'[]'::jsonb)
               from orders o where o.status='delivered' and o.deleted_at is null
                 and not exists (select 1 from book_journal j
                   where j.source='order' and j.source_id = o.id::text and not j.void)),
    'refunds', (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'number',o.order_number,
                 'amount',o.refund_amount)),'[]'::jsonb)
               from orders o where o.refund_status='refunded' and coalesce(o.refund_amount,0) > 0
                 and not exists (select 1 from book_journal j
                   where j.source='refund' and j.source_id = o.id::text and not j.void)),
    'issues', (select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'kind',i.kind,'detail',i.detail,
                 'amount',i.amount,'source',i.source,'source_id',i.source_id)),'[]'::jsonb)
               from book_issues i where not i.resolved))
$$;

-- ============================================================ 18. permissions
alter table public.book_accounts enable row level security;
alter table public.book_journal  enable row level security;
alter table public.book_lines    enable row level security;
alter table public.book_periods  enable row level security;
alter table public.book_issues   enable row level security;
alter table public.book_cat_map  enable row level security;

drop policy if exists "books owner all" on public.book_accounts;
create policy "books owner all" on public.book_accounts for all using (is_owner()) with check (is_owner());

drop policy if exists "books owner read" on public.book_journal;
create policy "books owner read" on public.book_journal for select using (is_owner());
drop policy if exists "books owner read" on public.book_lines;
create policy "books owner read" on public.book_lines for select using (is_owner());
drop policy if exists "books owner all" on public.book_periods;
create policy "books owner all" on public.book_periods for all using (is_owner()) with check (is_owner());
drop policy if exists "books owner read" on public.book_issues;
create policy "books owner read" on public.book_issues for select using (is_owner());
drop policy if exists "books owner all" on public.book_cat_map;
create policy "books owner all" on public.book_cat_map for all using (is_owner()) with check (is_owner());

-- the journal is written only through the functions: no direct insert from a browser
revoke insert, update, delete on public.book_journal from anon, authenticated;
revoke insert, update, delete on public.book_lines   from anon, authenticated;
revoke execute on function public.book_post_ledger(bigint)  from anon;
revoke execute on function public.book_post_order(bigint)   from anon;
revoke execute on function public.book_post_refund(bigint)  from anon;
revoke execute on function public.book_post_pending()       from anon;
revoke execute on function public.book_post_manual(date,text,jsonb,text) from anon;
revoke execute on function public.book_post_transfer(date,text,text,numeric,text) from anon;
revoke execute on function public.book_reverse(bigint,text) from anon;
revoke execute on function public.book_close_period(text)   from anon;
revoke execute on function public.book_reopen_period(text)  from anon;

-- ============================================================ 19. sanity check
-- Every journal must balance. This returns nothing when the books are sound.
create or replace view public.book_unbalanced as
  select j.id, j.source, j.source_id, sum(l.debit) d, sum(l.credit) c
  from book_journal j join book_lines l on l.journal_id = j.id
  group by j.id, j.source, j.source_id
  having sum(l.debit) <> sum(l.credit);
