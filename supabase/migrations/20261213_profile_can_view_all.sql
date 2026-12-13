-- Who sees every project. Everyone else sees only their own project's data in
-- the app (context/ProjectFilterContext.tsx). Admins always see everything.
alter table public.profiles add column if not exists can_view_all boolean not null default false;

-- Only an admin may change it (same guard as the other access fields).
create or replace function public.guard_profile_access_fields()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if auth.uid() is null then return new; end if;
  if exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then return new; end if;
  if new.role is distinct from old.role
     or new.is_approved is distinct from old.is_approved
     or new.can_edit_performance is distinct from old.can_edit_performance
     or new.can_edit_audit is distinct from old.can_edit_audit
     or new.can_edit_content is distinct from old.can_edit_content
     or new.can_view_all is distinct from old.can_view_all then
    raise exception 'Only an admin can change role, approval or access rights';
  end if;
  return new;
end $function$;

-- Sohaib, Rabih, Rasha and Robert see all projects.
update public.profiles set can_view_all = true
where email in ('salhassan@firstfix-ksa.com', 'rabie.elchaar@gmail.com', 'ralsouki@firstfix-ksa.com', 'rmaglonzo@firstfix-ksa.com');
