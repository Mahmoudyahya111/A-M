-- TELEGANT - the two bank routes, built to receive and empty of values.
--   1. pay_salary_map    one row per column of the bank's own salary-transfer template, and which
--                        of our payroll fields it carries. He fills this in; nothing is assumed.
--   2. pay_bank_field    the fields the bank hands him, with set / not set. No secret value is ever
--                        stored here: the client secret and the certificate live in the server's
--                        secret store, and this table only records that they are set.
-- Nothing in this file moves money and nothing sends itself.

create table if not exists public.pay_salary_map (
  id          bigserial primary key,
  bank        text not null default 'cib',
  ord         int  not null,
  col         text not null,                 -- the header exactly as the template prints it
  field       text not null default '',      -- our field, or empty for a column we do not fill
  sample      text,                          -- the template's own example row, for the preview
  created_at  timestamptz not null default now(),
  unique (bank, ord)
);

comment on table public.pay_salary_map is
  'TELEGANT salary transfer template: the bank''s columns in their order, and which payroll field each one carries. Written by the owner on the Salary file screen.';

create table if not exists public.pay_bank_field (
  bank      text not null default 'cib',
  key       text not null,
  value     text,                            -- only for fields that are not secret
  is_secret boolean not null default false,
  set_at    timestamptz,
  primary key (bank, key)
);

comment on table public.pay_bank_field is
  'TELEGANT bank connection: which fields are set. A secret field records only that it is set; its value is never stored in a table a browser can read.';

insert into public.pay_bank_field (bank, key, is_secret) values
  ('cib','base_url_sandbox', false),
  ('cib','base_url_live',    false),
  ('cib','company_id',       false),
  ('cib','client_id',        false),
  ('cib','client_secret',    true),
  ('cib','signing_cert',     true),
  ('cib','debit_account',    false),
  ('cib','callback_url',     false),
  ('cib','api_version',      false)
on conflict (bank, key) do nothing;

alter table public.pay_salary_map enable row level security;
alter table public.pay_bank_field enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename='pay_salary_map' and policyname='pay_salary_map_owner') then
    create policy pay_salary_map_owner on public.pay_salary_map
      for all using (exists (select 1 from profiles p where p.id = auth.uid() and p.role='owner' and p.status='approved'))
      with check (exists (select 1 from profiles p where p.id = auth.uid() and p.role='owner' and p.status='approved'));
  end if;
  if not exists (select 1 from pg_policies where tablename='pay_bank_field' and policyname='pay_bank_field_owner') then
    create policy pay_bank_field_owner on public.pay_bank_field
      for all using (exists (select 1 from profiles p where p.id = auth.uid() and p.role='owner' and p.status='approved'))
      with check (exists (select 1 from profiles p where p.id = auth.uid() and p.role='owner' and p.status='approved'));
  end if;
end $$;
