-- Potato Finance has its own database, the "potato-finance" project. Do not run
-- this on the journal's database.
--
-- People still sign in once, through the journal. The server sends a private
-- 256-bit key with every request (see lib/finance-db.ts). Rows belong to the
-- hash of that key, so the key itself is never stored here, and without it
-- nothing can be read or changed.

create schema if not exists private;
grant usage on schema private to anon;

create or replace function private.finance_owner()
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when header.key ~ '^[0-9a-f]{64}$'
      then encode(sha256(convert_to(header.key, 'UTF8')), 'hex')
  end
  from (
    select nullif(current_setting('request.headers', true), '')::json
      ->> 'x-finance-key' as key
  ) header
$$;
revoke all on function private.finance_owner() from public;
grant execute on function private.finance_owner() to anon;

create table if not exists public.finance_owners (
  owner text primary key check (owner ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

-- What is owed.
create table if not exists public.finance_debts (
  id uuid primary key default gen_random_uuid(),
  owner text not null default private.finance_owner()
    references public.finance_owners(owner) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0),
  monthly numeric(12, 2) check (monthly > 0),
  interest numeric(5, 2) check (interest > 0 and interest <= 100),
  created_at timestamptz not null default now(),
  unique (id, owner)
);

-- What repeats every month.
create table if not exists public.finance_bills (
  id uuid primary key default gen_random_uuid(),
  owner text not null default private.finance_owner()
    references public.finance_owners(owner) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind text not null default 'Bill' check (kind in ('Bill', 'Subscription')),
  amount numeric(12, 2) not null check (amount > 0),
  due_day smallint check (due_day between 1 and 31),
  created_at timestamptz not null default now(),
  unique (id, owner)
);

-- Money in and out. Removing a debt or a bill keeps its payments, so past
-- months stay correct.
create table if not exists public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  owner text not null default private.finance_owner()
    references public.finance_owners(owner) on delete cascade,
  entry_date date not null,
  kind text not null check (kind in ('in', 'spent', 'bill', 'debt')),
  amount numeric(12, 2) not null check (amount > 0),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  debt_id uuid,
  bill_id uuid,
  created_at timestamptz not null default now(),
  check (debt_id is null or kind = 'debt'),
  check (bill_id is null or kind = 'bill'),
  foreign key (debt_id, owner)
    references public.finance_debts(id, owner)
    on delete set null (debt_id),
  foreign key (bill_id, owner)
    references public.finance_bills(id, owner)
    on delete set null (bill_id)
);

create index if not exists finance_debts_owner_idx
  on public.finance_debts(owner, created_at);
create index if not exists finance_bills_owner_idx
  on public.finance_bills(owner, created_at);
create index if not exists finance_entries_owner_date_idx
  on public.finance_entries(owner, entry_date desc, created_at desc);
create index if not exists finance_entries_debt_idx
  on public.finance_entries(debt_id, owner);

-- A bill can be paid once a month, even if it is ticked on two devices.
create unique index if not exists finance_entries_bill_month_idx
  on public.finance_entries(
    bill_id,
    (extract(year from entry_date)),
    (extract(month from entry_date))
  )
  where bill_id is not null;

-- The address of this database is public, so a stranger could make up a key of
-- their own. They would only ever see their own rows, and these limits keep
-- them from filling the free plan.
create or replace function private.finance_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rows_now integer;
begin
  if new.owner is null or new.owner is distinct from private.finance_owner() then
    raise exception 'A finance key is needed' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.finance_owners where owner = new.owner
  ) then
    if (select count(*) from public.finance_owners) >= 25 then
      raise exception 'No more accounts can be added' using errcode = '53400';
    end if;
    insert into public.finance_owners(owner) values (new.owner)
      on conflict do nothing;
  end if;
  execute format('select count(*) from public.%I where owner = $1', tg_table_name)
    into rows_now using new.owner;
  if rows_now >= tg_argv[0]::integer then
    raise exception 'This list is full' using errcode = '53400';
  end if;
  return new;
end;
$$;
revoke all on function private.finance_guard() from public;

create or replace trigger finance_debts_guard
  before insert on public.finance_debts
  for each row execute function private.finance_guard('300');
create or replace trigger finance_bills_guard
  before insert on public.finance_bills
  for each row execute function private.finance_guard('300');
create or replace trigger finance_entries_guard
  before insert on public.finance_entries
  for each row execute function private.finance_guard('20000');

alter table public.finance_owners enable row level security;
alter table public.finance_debts enable row level security;
alter table public.finance_bills enable row level security;
alter table public.finance_entries enable row level security;

revoke all on table
  public.finance_owners, public.finance_debts, public.finance_bills,
  public.finance_entries
  from anon, authenticated;
grant select, insert, update, delete on table
  public.finance_debts, public.finance_bills, public.finance_entries
  to anon;

drop policy if exists "the key holder manages own debts"
  on public.finance_debts;
create policy "the key holder manages own debts"
  on public.finance_debts for all to anon
  using (owner = (select private.finance_owner()))
  with check (owner = (select private.finance_owner()));
drop policy if exists "the key holder manages own bills"
  on public.finance_bills;
create policy "the key holder manages own bills"
  on public.finance_bills for all to anon
  using (owner = (select private.finance_owner()))
  with check (owner = (select private.finance_owner()));
drop policy if exists "the key holder manages own entries"
  on public.finance_entries;
create policy "the key holder manages own entries"
  on public.finance_entries for all to anon
  using (owner = (select private.finance_owner()))
  with check (owner = (select private.finance_owner()));

notify pgrst, 'reload schema';
