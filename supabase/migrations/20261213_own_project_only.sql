-- Each user reads only their own project's data, enforced by the database.
-- Admins and people with profiles.can_view_all read every project. The rule
-- is added as a RESTRICTIVE select policy, so every existing policy still
-- applies on top of it. Matching follows the app (lib/projectNames.ts):
-- job codes (J0150 ...) count as their project, case and spaces ignored.

-- A stored project value as the app reads it, lower-cased.
create or replace function public.norm_project(p text)
returns text
language sql
immutable
set search_path = public
as $$
  select lower(trim(case
    when m is not null then coalesce('{"J0150": "ADF", "J0209": "KSP", "J0223": "ROSEWOOD", "J0231": "WELLNESS", "J0233": "P06", "J0235": "P09", "J0254": "MISK", "J0256": "RCRC", "J0261": "Al-Arab Hospital", "J0265": "KSKD", "J0266": "Al-Arab Hospital", "J0271": "Al-Madinah", "J0275": "Al-Qiddya Hotels"}'::jsonb ->> upper(m[1]), '')
    else coalesce(p, '')
  end))
  from (select regexp_match(trim(coalesce(p, '')), '^(?:P[0-9]+[[:space:]]*-[[:space:]]*)?(J[0-9]{3,})$', 'i') as m) x;
$$;

-- The signed-in user's reach: '*' = every project; otherwise their project
-- (as norm_project gives it); '' = nothing (no profile, or no project).
create or replace function public.my_project_scope()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select case when p.role = 'admin' or coalesce(p.can_view_all, false) then '*' else public.norm_project(p.project) end
     from public.profiles p where p.id = auth.uid()),
    ''
  );
$$;

grant execute on function public.norm_project(text) to authenticated;
grant execute on function public.my_project_scope() to authenticated;

create policy "own project only" on public.observations as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.incidents as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.permits as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.checklist_submissions as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.daily_kpi_records as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.weekly_kpi_records as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.hse_audits as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.hse_performance as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.iir_reports as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.employees as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project) = (select public.my_project_scope())));

create policy "own project only" on public.ppe_passport as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project) = (select public.my_project_scope())));

create policy "own project only" on public.toolbox_talk_records as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_asset_register as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_diesel_issuance as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_diesel_stock as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_downtime_log as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_equipment_log as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_operation_log as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_operators_owned as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_operators_rented as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_scheduled_maintenance as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_summary as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.pmv_utilization_log as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*'
         or ((select public.my_project_scope()) <> '' and public.norm_project(project_name) = (select public.my_project_scope())));

create policy "own project only" on public.observation_photos as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*' or exists (select 1 from public.observations x where x.id = observation_id));

create policy "own project only" on public.hse_audit_findings as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*' or exists (select 1 from public.hse_audits x where x.id = audit_id));

create policy "own project only" on public.incident_corrective_actions as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*' or exists (select 1 from public.incidents x where x.id = incident_id));

create policy "own project only" on public.incident_investigations as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*' or exists (select 1 from public.incidents x where x.id = incident_id));

create policy "own project only" on public.disciplinary_records as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*' or exists (select 1 from public.employees x where x.id = employee_id));

create policy "own project only" on public.hse_training_records as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*' or exists (select 1 from public.employees x where x.id = employee_id));

create policy "own project only" on public.ppe_records as restrictive for select to authenticated
  using ((select public.my_project_scope()) = '*' or exists (select 1 from public.employees x where x.id = employee_id));

-- Live screen totals, with permits / injuries / LSR (new name: the old
-- live_project_totals stays as it was, nothing is dropped).
create or replace function public.live_project_stats()
returns table (project_name text, observations bigint, good_practices bigint, incidents bigint, injuries bigint, lsr bigint, permits bigint, safe_hours numeric)
language sql
stable
security invoker
set search_path = public
as $$
  with o as (
    select project_name p,
           count(*) filter (where not (observation_type = 'Good Practice' or status = 'Good Practice')) obs,
           count(*) filter (where observation_type = 'Good Practice' or status = 'Good Practice') gp
    from observations where coalesce(status, '') <> 'Cancelled' group by 1
  ),
  i as (
    select project_name p,
           count(*) filter (where coalesce(incident_category, '') <> 'LSR Violation') n,
           count(*) filter (where incident_category in ('First Aid Case', 'Recordable Injury', 'Medical Treatment Case', 'Restricted Work Case', 'Lost Time Incident', 'Lost Time Injury', 'Fatality')) inj,
           count(*) filter (where incident_category = 'LSR Violation') lsr
    from incidents group by 1
  ),
  pm as (select project_name p, count(*) n from permits group by 1),
  w as (select project_name p, sum(total_safe_work_hours) h from weekly_kpi_records group by 1),
  d as (
    select project_name p,
           sum(case when values->>'totalSafeWorkHours' ~ '^[0-9]+(\.[0-9]+)?$' then (values->>'totalSafeWorkHours')::numeric else 0 end) h
    from daily_kpi_records group by 1
  )
  select p, coalesce(o.obs, 0), coalesce(o.gp, 0), coalesce(i.n, 0), coalesce(i.inj, 0), coalesce(i.lsr, 0), coalesce(pm.n, 0), coalesce(w.h, 0) + coalesce(d.h, 0)
  from o full join i using (p) full join pm using (p) full join w using (p) full join d using (p)
  where p is not null;
$$;

create or replace function public.live_manpower()
returns table (project text, staff bigint, hse bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select project,
         count(*) filter (where not coalesce(department ~* '(hse|hsse|safety)', false)),
         count(*) filter (where coalesce(department ~* '(hse|hsse|safety)', false))
  from employees where project is not null group by project;
$$;

grant execute on function public.live_project_stats() to authenticated;
grant execute on function public.live_manpower() to authenticated;
