-- Page password. Each person who may open a private page sets their own
-- password on the first visit (stored only as a bcrypt hash). The page data
-- can no longer be read directly: only read_page_data() returns it, and only
-- with the right password. 5 wrong tries lock the page for 15 minutes.
create table if not exists public.private_page_lock (
  page text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  pw_hash text not null,
  fails int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  primary key (page, user_id)
);
alter table public.private_page_lock enable row level security;
revoke all on public.private_page_lock from anon, authenticated;

drop policy if exists "Only people given the page can read its data" on public.private_page_data;
revoke select on public.private_page_data from authenticated;

create or replace function public.page_lock_info(p text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_open_page(p) then return null; end if;
  return json_build_object('has_password',
    exists (select 1 from public.private_page_lock where page = p and user_id = auth.uid()));
end $$;

-- First visit only; a reset is done in SQL (delete the person's row).
create or replace function public.set_page_password(p text, pw text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.can_open_page(p) or length(coalesce(pw, '')) < 8 then return false; end if;
  insert into public.private_page_lock (page, user_id, pw_hash)
  values (p, auth.uid(), extensions.crypt(pw, extensions.gen_salt('bf', 10)))
  on conflict (page, user_id) do nothing;
  return found;
end $$;

-- The page data, with the right password only.
create or replace function public.read_page_data(p text, pw text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare l record; d jsonb; u timestamptz;
begin
  if not public.can_open_page(p) then return json_build_object('error', 'denied'); end if;
  select * into l from public.private_page_lock where page = p and user_id = auth.uid() for update;
  if not found then return json_build_object('error', 'no_password'); end if;
  if l.locked_until is not null and l.locked_until > now() then
    return json_build_object('error', 'locked', 'until', l.locked_until);
  end if;
  if l.pw_hash <> extensions.crypt(pw, l.pw_hash) then
    update public.private_page_lock
       set fails = l.fails + 1,
           locked_until = case when l.fails + 1 >= 5 then now() + interval '15 minutes' else null end
     where page = p and user_id = auth.uid();
    return json_build_object('error', 'wrong', 'left', greatest(0, 4 - l.fails));
  end if;
  update public.private_page_lock set fails = 0, locked_until = null where page = p and user_id = auth.uid();
  select data, updated_at into d, u from public.private_page_data where page = p and section = 'dash';
  if d is null then
    select (string_agg(data #>> '{}', '' order by (substring(section from 6))::int))::jsonb, max(updated_at)
      into d, u from public.private_page_data where page = p and section like 'chunk%';
  end if;
  if d is null then return json_build_object('error', 'empty'); end if;
  return json_build_object('data', d, 'updated_at', u);
end $$;

revoke all on function public.page_lock_info(text) from public, anon;
revoke all on function public.set_page_password(text, text) from public, anon;
revoke all on function public.read_page_data(text, text) from public, anon;
grant execute on function public.page_lock_info(text) to authenticated;
grant execute on function public.set_page_password(text, text) to authenticated;
grant execute on function public.read_page_data(text, text) to authenticated;

-- Moataz asked to see the page too (with his own password).
insert into public.private_page_access (page, user_id)
values ('team-insights', '418eb11b-cf51-4f22-90df-e9c22e6a570b')
on conflict do nothing;
