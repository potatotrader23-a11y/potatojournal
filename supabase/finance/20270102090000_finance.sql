-- Potato Finance has its own database, the "potato-finance" project. Do not run
-- this on the journal's database.
--
-- People still sign in once, through the journal. The server sends a private
-- 256-bit key with every request (see lib/finance-db.ts). Rows belong to the
-- hash of that key, so the key itself is never stored here.
--
-- On top of the key there is a six-digit passcode. It is checked here, not in
-- the browser: a right passcode gives a token for twelve hours, and without the
-- token nothing can be read or changed, even with the key.

create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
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

-- To reset a forgotten passcode, delete its row here. Entries are kept, and the
-- next visit asks for a new one.
create table if not exists public.finance_passcodes (
  owner text primary key
    references public.finance_owners(owner) on delete cascade,
  code_hash text not null,
  misses integer not null default 0,
  wait_until timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.finance_sessions (
  token_hash text primary key,
  owner text not null
    references public.finance_passcodes(owner) on delete cascade,
  expires_at timestamptz not null default now() + interval '12 hours'
);
create index if not exists finance_sessions_owner_idx
  on public.finance_sessions(owner);

-- The owner, once the passcode has been given. Null while locked.
create or replace function private.finance_access()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select session.owner
  from public.finance_sessions session
  where session.owner = private.finance_owner()
    and session.expires_at > now()
    and session.token_hash = encode(
      sha256(convert_to(
        nullif(current_setting('request.headers', true), '')::json
          ->> 'x-finance-unlock',
        'UTF8'
      )),
      'hex'
    )
$$;
revoke all on function private.finance_access() from public;
grant execute on function private.finance_access() to anon;

-- The address of this database is public, so a stranger could make up a key of
-- their own. They would only ever see their own rows, and the limits here and
-- below keep them from filling the free plan.
create or replace function private.finance_register(person text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.finance_owners where owner = person) then
    return;
  end if;
  if (select count(*) from public.finance_owners) >= 25 then
    raise exception 'No more accounts can be added' using errcode = '53400';
  end if;
  insert into public.finance_owners(owner) values (person)
    on conflict do nothing;
end;
$$;
revoke all on function private.finance_register(text) from public;

create or replace function private.finance_session(person text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  delete from public.finance_sessions
    where owner = person and expires_at <= now();
  insert into public.finance_sessions(token_hash, owner)
    values (encode(sha256(convert_to(token, 'UTF8')), 'hex'), person);
  return token;
end;
$$;
revoke all on function private.finance_session(text) from public;

-- Whether a passcode exists, and whether this request has given it.
create or replace function public.finance_state()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'set', exists (
      select 1 from public.finance_passcodes
      where owner = private.finance_owner()
    ),
    'open', private.finance_access() is not null
  )
$$;
revoke all on function public.finance_state()
  from public, anon, authenticated;
grant execute on function public.finance_state() to anon;

-- Checks a passcode. Five misses are free, then each one costs a longer wait,
-- up to an hour. Misses are returned, not raised, so they are always counted.
create or replace function public.finance_unlock(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  person text := private.finance_owner();
  saved public.finance_passcodes%rowtype;
begin
  if person is null then
    raise exception 'A finance key is needed' using errcode = '42501';
  end if;
  select * into saved from public.finance_passcodes
    where owner = person for update;
  if not found then
    return jsonb_build_object('status', 'new');
  end if;
  if saved.wait_until > now() then
    return jsonb_build_object(
      'status', 'wait',
      'seconds', ceil(extract(epoch from saved.wait_until - now()))
    );
  end if;
  if code ~ '^[0-9]{6}$'
    and extensions.crypt(code, saved.code_hash) = saved.code_hash then
    update public.finance_passcodes
      set misses = 0, wait_until = null where owner = person;
    return jsonb_build_object(
      'status', 'open', 'token', private.finance_session(person)
    );
  end if;
  update public.finance_passcodes
    set misses = saved.misses + 1,
      wait_until = case when saved.misses >= 4
        then now() + least(power(2, least(saved.misses - 4, 6)), 60)
          * interval '1 minute'
      end
    where owner = person
    returning * into saved;
  if saved.wait_until is not null then
    return jsonb_build_object(
      'status', 'wait',
      'seconds', ceil(extract(epoch from saved.wait_until - now()))
    );
  end if;
  return jsonb_build_object('status', 'wrong', 'left', 5 - saved.misses);
end;
$$;
revoke all on function public.finance_unlock(text)
  from public, anon, authenticated;
grant execute on function public.finance_unlock(text) to anon;

-- Chooses the first passcode, or changes it with the current one.
create or replace function public.finance_set_passcode(
  code text,
  current_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  person text := private.finance_owner();
  checked jsonb;
begin
  if person is null then
    raise exception 'A finance key is needed' using errcode = '42501';
  end if;
  if code is null or code !~ '^[0-9]{6}$' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if exists (
    select 1 from public.finance_passcodes where owner = person
  ) then
    checked := public.finance_unlock(coalesce(current_code, ''));
    if checked ->> 'status' <> 'open' then
      return checked;
    end if;
    -- Other devices have to give the new one.
    delete from public.finance_sessions where owner = person;
    update public.finance_passcodes
      set code_hash = extensions.crypt(code, extensions.gen_salt('bf', 10))
      where owner = person;
  else
    perform private.finance_register(person);
    insert into public.finance_passcodes(owner, code_hash)
      values (person, extensions.crypt(code, extensions.gen_salt('bf', 10)));
  end if;
  return jsonb_build_object(
    'status', 'open', 'token', private.finance_session(person)
  );
end;
$$;
revoke all on function public.finance_set_passcode(text, text)
  from public, anon, authenticated;
grant execute on function public.finance_set_passcode(text, text) to anon;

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

-- Every new row needs the passcode, and each list has a limit.
create or replace function private.finance_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rows_now integer;
begin
  if new.owner is null or new.owner is distinct from private.finance_access() then
    raise exception 'The passcode is needed' using errcode = '42501';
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
alter table public.finance_passcodes enable row level security;
alter table public.finance_sessions enable row level security;
alter table public.finance_debts enable row level security;
alter table public.finance_bills enable row level security;
alter table public.finance_entries enable row level security;

revoke all on table
  public.finance_owners, public.finance_passcodes, public.finance_sessions,
  public.finance_debts, public.finance_bills, public.finance_entries
  from anon, authenticated;
grant select, insert, update, delete on table
  public.finance_debts, public.finance_bills, public.finance_entries
  to anon;

drop policy if exists "the unlocked owner manages own debts"
  on public.finance_debts;
create policy "the unlocked owner manages own debts"
  on public.finance_debts for all to anon
  using (owner = (select private.finance_access()))
  with check (owner = (select private.finance_access()));
drop policy if exists "the unlocked owner manages own bills"
  on public.finance_bills;
create policy "the unlocked owner manages own bills"
  on public.finance_bills for all to anon
  using (owner = (select private.finance_access()))
  with check (owner = (select private.finance_access()));
drop policy if exists "the unlocked owner manages own entries"
  on public.finance_entries;
create policy "the unlocked owner manages own entries"
  on public.finance_entries for all to anon
  using (owner = (select private.finance_access()))
  with check (owner = (select private.finance_access()));

notify pgrst, 'reload schema';
