-- A person can see more than one project: profiles.extra_projects (besides their own project).
alter table public.profiles add column if not exists extra_projects text[] not null default '{}';
create or replace function public.my_projects() returns text[] language sql stable security definer set search_path=public as $$
  select coalesce((select array_remove(array(select public.norm_project(x) from unnest(array[p.project] || coalesce(p.extra_projects,'{}')) x), '') from public.profiles p where p.id=auth.uid()), '{}'::text[]);
$$;
grant execute on function public.my_projects() to authenticated;
do $$
declare r record; col text;
begin
  for r in select tablename from pg_policies where schemaname='public' and policyname='own project only' and qual ilike '%norm_project(%' loop
    col := case when exists (select 1 from information_schema.columns where table_schema='public' and table_name=r.tablename and column_name='project_name') then 'project_name' else 'project' end;
    execute format('alter policy "own project only" on public.%I using ((select public.my_project_scope()) = ''*'' or public.norm_project(%I) = any(((select public.my_projects()))::text[]))', r.tablename, col);
  end loop;
end $$;
update profiles set extra_projects='{Al-Madinah}' where email='hasi@firstfix-ksa.com';
update profiles set extra_projects='{ROSEWOOD}' where email='mnalam@firstfix-ksa.com';
