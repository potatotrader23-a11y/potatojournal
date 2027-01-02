-- The passcode is now a choice. Without one, the private key alone opens the
-- entries, so being signed in to Potato OS is the only lock. Anyone who has a
-- passcode still has to give it: nothing changes until their row is removed.
--
-- Run this on the "potato-finance" project only.

create or replace function private.finance_access()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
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
    ),
    (
      select person.owner
      from public.finance_owners person
      where person.owner = private.finance_owner()
        and not exists (
          select 1 from public.finance_passcodes saved
          where saved.owner = person.owner
        )
    )
  )
$$;
revoke all on function private.finance_access() from public;
grant execute on function private.finance_access() to anon;

-- The first visit, now that it no longer starts with choosing a passcode.
create or replace function public.finance_begin()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  person text := private.finance_owner();
begin
  if person is null then
    raise exception 'A finance key is needed' using errcode = '42501';
  end if;
  perform private.finance_register(person);
end;
$$;
revoke all on function public.finance_begin()
  from public, anon, authenticated;
grant execute on function public.finance_begin() to anon;

notify pgrst, 'reload schema';
