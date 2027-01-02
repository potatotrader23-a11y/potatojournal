-- Everything in Potato OS that is not trading or money: reminders, links, TV
-- shows, trivia, games and the Home settings. They live next to Potato Finance
-- and belong to the same private key (see lib/finance-db.ts), but Finance's own
-- passcode does not lock them.
--
-- Run this on the "potato-finance" project only, after the finance files.

create table if not exists public.os_items (
  owner text not null default private.finance_owner()
    references public.finance_owners(owner) on delete cascade,
  kind text not null check (
    kind in ('reminder', 'link', 'show', 'trivia', 'game', 'save', 'prefs')
  ),
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  data jsonb not null check (
    jsonb_typeof(data) = 'object' and pg_column_size(data) <= 2000000
  ),
  updated_at timestamptz not null default now(),
  primary key (owner, kind, id)
);

-- Game files, in pieces small enough for one request.
create table if not exists public.os_files (
  owner text not null default private.finance_owner()
    references public.finance_owners(owner) on delete cascade,
  file text not null check (file ~ '^[A-Za-z0-9_.-]{1,90}$'),
  part smallint not null check (part between 0 and 40),
  body text not null check (octet_length(body) <= 3000000),
  primary key (owner, file, part)
);

-- Each list has a limit, so nothing can fill the free plan.
create or replace function private.os_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  most integer;
begin
  if new.owner is null
    or new.owner is distinct from private.finance_owner() then
    raise exception 'A key is needed' using errcode = '42501';
  end if;
  if tg_table_name = 'os_files' then
    if not exists (
      select 1 from public.os_files
      where owner = new.owner and file = new.file and part = new.part
    ) and (
      select coalesce(sum(pg_column_size(body)), 0)
      from public.os_files where owner = new.owner
    ) > 150000000 then
      raise exception 'The arcade is full' using errcode = '53400';
    end if;
    return new;
  end if;
  most := case new.kind
    when 'reminder' then 3000
    when 'link' then 1000
    when 'trivia' then 4000
    when 'show' then 200
    when 'prefs' then 5
    else 100
  end;
  if not exists (
    select 1 from public.os_items
    where owner = new.owner and kind = new.kind and id = new.id
  ) and (
    select count(*) from public.os_items
    where owner = new.owner and kind = new.kind
  ) >= most then
    raise exception 'This list is full' using errcode = '53400';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.os_guard() from public;

create or replace trigger os_items_guard
  before insert or update on public.os_items
  for each row execute function private.os_guard();
create or replace trigger os_files_guard
  before insert on public.os_files
  for each row execute function private.os_guard();

alter table public.os_items enable row level security;
alter table public.os_files enable row level security;
revoke all on table public.os_items, public.os_files from anon, authenticated;
grant select, insert, update, delete
  on table public.os_items, public.os_files to anon;

drop policy if exists "the owner manages own things" on public.os_items;
create policy "the owner manages own things"
  on public.os_items for all to anon
  using (owner = (select private.finance_owner()))
  with check (owner = (select private.finance_owner()));
drop policy if exists "the owner manages own files" on public.os_files;
create policy "the owner manages own files"
  on public.os_files for all to anon
  using (owner = (select private.finance_owner()))
  with check (owner = (select private.finance_owner()));

notify pgrst, 'reload schema';
