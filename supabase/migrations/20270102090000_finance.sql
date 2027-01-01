-- Potato Finance: what is owed, what repeats every month, and money in and out.
create table if not exists public.finance_debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  amount numeric(12, 2) not null check (amount > 0),
  monthly numeric(12, 2) check (monthly > 0),
  interest numeric(5, 2) check (interest > 0 and interest <= 100),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.finance_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind text not null default 'Bill' check (kind in ('Bill', 'Subscription')),
  amount numeric(12, 2) not null check (amount > 0),
  due_day smallint check (due_day between 1 and 31),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- Removing a debt or a bill keeps its payments, so past months stay correct.
create table if not exists public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  kind text not null check (kind in ('in', 'spent', 'bill', 'debt')),
  amount numeric(12, 2) not null check (amount > 0),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  debt_id uuid,
  bill_id uuid,
  created_at timestamptz not null default now(),
  check (debt_id is null or kind = 'debt'),
  check (bill_id is null or kind = 'bill'),
  foreign key (debt_id, user_id)
    references public.finance_debts(id, user_id)
    on delete set null (debt_id),
  foreign key (bill_id, user_id)
    references public.finance_bills(id, user_id)
    on delete set null (bill_id)
);

create index if not exists finance_debts_user_idx
  on public.finance_debts(user_id, created_at);
create index if not exists finance_bills_user_idx
  on public.finance_bills(user_id, created_at);
create index if not exists finance_entries_user_date_idx
  on public.finance_entries(user_id, entry_date desc, created_at desc);
create index if not exists finance_entries_debt_idx
  on public.finance_entries(debt_id, user_id);

-- A bill can be paid once a month, even if it is ticked on two devices.
create unique index if not exists finance_entries_bill_month_idx
  on public.finance_entries(
    bill_id,
    (extract(year from entry_date)),
    (extract(month from entry_date))
  )
  where bill_id is not null;

alter table public.finance_debts enable row level security;
alter table public.finance_bills enable row level security;
alter table public.finance_entries enable row level security;

revoke all on table
  public.finance_debts, public.finance_bills, public.finance_entries
  from anon, authenticated;
grant select, insert, update, delete on table
  public.finance_debts, public.finance_bills, public.finance_entries
  to authenticated;

drop policy if exists "users manage own finance debts"
  on public.finance_debts;
create policy "users manage own finance debts"
  on public.finance_debts for all to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);
drop policy if exists "users manage own finance bills"
  on public.finance_bills;
create policy "users manage own finance bills"
  on public.finance_bills for all to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);
drop policy if exists "users manage own finance entries"
  on public.finance_entries;
create policy "users manage own finance entries"
  on public.finance_entries for all to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

notify pgrst, 'reload schema';
