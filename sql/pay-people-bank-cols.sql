-- The bank needs these per person, and only he has them. Nothing is filled in here.
alter table public.pay_people add column if not exists iban text;
alter table public.pay_people add column if not exists account_no text;
alter table public.pay_people add column if not exists bank_code text;
alter table public.pay_people add column if not exists purpose_code text;
comment on column public.pay_people.iban is 'TELEGANT salary transfer: the IBAN he was given. Empty means the salary file refuses that person rather than writing a blank.';
comment on column public.pay_people.account_no is 'TELEGANT salary transfer: the account number, when the bank template asks for one instead of an IBAN.';
comment on column public.pay_people.bank_code is 'TELEGANT salary transfer: the bank code, when the template carries one.';
comment on column public.pay_people.purpose_code is 'TELEGANT salary transfer: the purpose code the bank requires, if any.';
