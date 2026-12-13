-- Private pages: a page and its data can be opened only by the people listed
-- in private_page_access. That list has no policies at all, so nobody can read
-- or change it from the app (admins included); it is changed only in SQL.
create table if not exists public.private_page_access (
  page text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (page, user_id)
);
alter table public.private_page_access enable row level security;
revoke all on public.private_page_access from anon, authenticated;

create or replace function public.can_open_page(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.private_page_access a where a.page = p and a.user_id = auth.uid());
$$;
revoke all on function public.can_open_page(text) from public, anon;
grant execute on function public.can_open_page(text) to authenticated;

create table if not exists public.private_page_data (
  page text not null,
  section text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (page, section)
);
alter table public.private_page_data enable row level security;
revoke all on public.private_page_data from anon;
revoke insert, update, delete on public.private_page_data from authenticated;
grant select on public.private_page_data to authenticated;
create policy "Only people given the page can read its data"
  on public.private_page_data for select to authenticated
  using (public.can_open_page(page));

-- Team Insights: Rasha Al Souki only.
insert into public.private_page_access (page, user_id)
values ('team-insights', '2f0ec222-0591-4acd-bf00-b38b2b25aba4')
on conflict do nothing;
