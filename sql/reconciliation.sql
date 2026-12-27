-- TELEGANT - Reconciliation: statement lines against the books, account by account
-- Applied: no. Written 26 Dec 2026. Undo: sql/reconciliation-undo.sql
--
-- What this adds, and nothing else:
--   1. recon_statements  one imported statement (CSV, Excel or text PDF) for one account
--   2. recon_lines       every line of that statement, and what it was matched to
--   3. recon_ignores     books entries he has said are not expected on a statement
--   4. recon_counts      a counted balance he typed for an account that has no statement (cash)
--   5. two columns on book_accounts so each account remembers its own matching rules
--
-- It writes nothing to book_journal, and the only existing table it touches is book_accounts,
-- where it adds two nullable-with-default columns. No existing row is changed, nothing is dropped.
--
-- A statement line that is missing from the books is posted only when he presses it, and only
-- through book_post_manual or book_post_transfer, which refuse an entry that does not balance.
-- Nothing on this page changes the books on its own.
--
-- How the balance difference is proved, so every figure reconciles or says why it does not:
--   difference = statement closing - books balance at the same day
--              = (statement opening - books opening)
--              + (statement lines not matched to the books)
--              - (books entries not matched to the statement)
-- The tab prints those four parts and their sum, so the difference is explained, not asserted.

-- ============================================================ 1. per-account matching rules
-- A bank statement and a cash pot do not need the same date window or the same fee tolerance,
-- so the rules sit on the account, not in the code.
alter table public.book_accounts add column if not exists recon_window_days int not null default 3;
alter table public.book_accounts add column if not exists recon_tolerance numeric(12,2) not null default 0.50;
alter table public.book_accounts drop constraint if exists book_accounts_recon_window_chk;
alter table public.book_accounts add constraint book_accounts_recon_window_chk check (recon_window_days between 0 and 60);
alter table public.book_accounts drop constraint if exists book_accounts_recon_tol_chk;
alter table public.book_accounts add constraint book_accounts_recon_tol_chk check (recon_tolerance >= 0 and recon_tolerance <= 1000);

comment on column public.book_accounts.recon_window_days is 'How many days apart a statement line and a books entry may be and still be offered as a match.';
comment on column public.book_accounts.recon_tolerance is 'How much the two amounts may differ (bank fee, rounding) and still be offered as a match.';

-- ============================================================ 2. one imported statement
create table if not exists public.recon_statements (
  id           bigserial primary key,
  account_id   int not null references public.book_accounts(id) on delete cascade,
  source_name  text,                       -- the file name he chose, kept so he knows what this is
  source_kind  text check (source_kind in ('csv','xlsx','pdf')),
  period_from  date not null,
  period_to    date not null,
  opening      numeric(14,2),              -- as the statement shows it, or worked out from the first line
  closing      numeric(14,2),
  currency     text not null default 'EGP',
  line_count   int not null default 0,
  note         text,                       -- anything the parser could not read, in his words
  created_at   timestamptz not null default now(),
  created_by   text
);

comment on table public.recon_statements is 'TELEGANT reconciliation: one statement he imported for one account. Working papers only; the journal is untouched.';

create index if not exists recon_statements_account on public.recon_statements(account_id, period_from desc);

-- ============================================================ 3. the lines of that statement
create table if not exists public.recon_lines (
  id            bigserial primary key,
  statement_id  bigint not null references public.recon_statements(id) on delete cascade,
  account_id    int not null references public.book_accounts(id) on delete cascade,
  line_no       int not null,
  entry_date    date not null,
  description   text,
  reference     text,
  debit         numeric(14,2) not null default 0,   -- money out of the account, as the statement shows it
  credit        numeric(14,2) not null default 0,   -- money into the account
  amount        numeric(14,2) not null,             -- credit - debit: in is positive
  balance       numeric(14,2),                      -- running balance when the statement prints one
  status        text not null default 'open' check (status in ('open','matched','ignored')),
  match_journal bigint references public.book_journal(id) on delete set null,
  match_kind    text check (match_kind in ('auto','manual')),
  posted_journal bigint references public.book_journal(id) on delete set null,
  note          text,
  created_at    timestamptz not null default now()
);

comment on table public.recon_lines is 'TELEGANT reconciliation: one line of an imported statement, and the journal entry it was matched to (or that he posted from it).';

create index if not exists recon_lines_statement on public.recon_lines(statement_id, line_no);
create index if not exists recon_lines_account on public.recon_lines(account_id, entry_date);
-- one journal entry cannot be matched to two statement lines on the same account
create unique index if not exists recon_lines_one_match
  on public.recon_lines(account_id, match_journal) where match_journal is not null;

-- ============================================================ 4. books entries not expected on a statement
create table if not exists public.recon_ignores (
  account_id  int not null references public.book_accounts(id) on delete cascade,
  journal_id  bigint not null references public.book_journal(id) on delete cascade,
  note        text,
  created_at  timestamptz not null default now(),
  created_by  text,
  primary key (account_id, journal_id)
);

comment on table public.recon_ignores is 'TELEGANT reconciliation: books entries he has said will never appear on this account statement (a fee he handles elsewhere, an internal transfer).';

-- ============================================================ 5. a counted balance, for accounts with no statement
create table if not exists public.recon_counts (
  id          bigserial primary key,
  account_id  int not null references public.book_accounts(id) on delete cascade,
  count_date  date not null,
  counted     numeric(14,2) not null,
  note        text,
  created_at  timestamptz not null default now(),
  created_by  text
);

comment on table public.recon_counts is 'TELEGANT reconciliation: what he actually counted in a pot on a day (cash in the drawer), to compare with the books when the pot has no statement.';

create index if not exists recon_counts_account on public.recon_counts(account_id, count_date desc);

-- ============================================================ 6. reading the books side
-- The books balance of one account on a day, as the books show it (debit - credit).
create or replace function public.recon_balance(p_account int, p_at date) returns numeric
language sql stable set search_path = public as $$
  select coalesce(sum(l.debit - l.credit), 0)
  from book_lines l join book_journal j on j.id = l.journal_id
  where l.account_id = p_account and j.entry_date <= p_at
    and not j.void and j.source <> 'reversal'   -- a reversed entry is void plus its reversal: the books leave both out
$$;

-- One row per journal entry that touched this account between two days: the shape a statement
-- has, so the two can be put side by side. amount = debit - credit (money in is positive for a
-- money pot); running is the balance after that entry.
create or replace function public.recon_book_rows(p_account int, p_from date, p_to date)
returns table(journal_id bigint, entry_date date, source text, source_id text, memo text,
              memo_ar text, partner text, debit numeric, credit numeric, amount numeric, running numeric)
language sql stable set search_path = public as $$
  with r as (
    select j.id, j.entry_date, j.source, j.source_id, j.memo, j.memo_ar,
           nullif(max(coalesce(l.partner,'')),'') as partner,
           sum(l.debit)::numeric(14,2)  as debit,
           sum(l.credit)::numeric(14,2) as credit
    from book_lines l join book_journal j on j.id = l.journal_id
    where l.account_id = p_account and j.entry_date between p_from and p_to
      and not j.void and j.source <> 'reversal'
    group by j.id, j.entry_date, j.source, j.source_id, j.memo, j.memo_ar
  )
  select id, entry_date, source, source_id, memo, memo_ar, partner, debit, credit,
         (debit - credit)::numeric(14,2) as amount,
         sum(debit - credit) over (order by entry_date, id)::numeric(14,2) as running
  from r
  order by entry_date, id
$$;

revoke execute on function public.recon_balance(int,date) from anon;
revoke execute on function public.recon_book_rows(int,date,date) from anon;

-- ============================================================ 7. permissions
-- Working papers the owner writes from the browser; the journal itself stays functions-only.
alter table public.recon_statements enable row level security;
alter table public.recon_lines      enable row level security;
alter table public.recon_ignores    enable row level security;
alter table public.recon_counts     enable row level security;

drop policy if exists "recon owner all" on public.recon_statements;
create policy "recon owner all" on public.recon_statements for all using (is_owner()) with check (is_owner());
drop policy if exists "recon owner all" on public.recon_lines;
create policy "recon owner all" on public.recon_lines for all using (is_owner()) with check (is_owner());
drop policy if exists "recon owner all" on public.recon_ignores;
create policy "recon owner all" on public.recon_ignores for all using (is_owner()) with check (is_owner());
drop policy if exists "recon owner all" on public.recon_counts;
create policy "recon owner all" on public.recon_counts for all using (is_owner()) with check (is_owner());

grant select, insert, update, delete on public.recon_statements to authenticated;
grant select, insert, update, delete on public.recon_lines      to authenticated;
grant select, insert, update, delete on public.recon_ignores    to authenticated;
grant select, insert, update, delete on public.recon_counts     to authenticated;
grant usage, select on sequence public.recon_statements_id_seq to authenticated;
grant usage, select on sequence public.recon_lines_id_seq      to authenticated;
grant usage, select on sequence public.recon_counts_id_seq     to authenticated;
revoke all on public.recon_statements from anon;
revoke all on public.recon_lines      from anon;
revoke all on public.recon_ignores    from anon;
revoke all on public.recon_counts     from anon;
