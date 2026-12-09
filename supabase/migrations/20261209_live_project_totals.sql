-- Per-project totals for the live TV screen (/live). SECURITY INVOKER: each
-- table's own RLS still decides what the caller can read.
drop function if exists public.live_project_totals();
create or replace function public.live_project_totals()
returns table (
  project_name text,
  observations bigint,
  good_practices bigint,
  incidents bigint,
  injuries bigint,
  lsr bigint,
  permits bigint,
  safe_hours numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with o as (
    select project_name p,
           count(*) filter (where not (observation_type = 'Good Practice' or status = 'Good Practice')) obs,
           count(*) filter (where observation_type = 'Good Practice' or status = 'Good Practice') gp
    from observations
    where coalesce(status, '') <> 'Cancelled'
    group by 1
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
  select p, coalesce(o.obs, 0), coalesce(o.gp, 0), coalesce(i.n, 0), coalesce(i.inj, 0), coalesce(i.lsr, 0), coalesce(pm.n, 0),
         coalesce(w.h, 0) + coalesce(d.h, 0)
  from o full join i using (p) full join pm using (p) full join w using (p) full join d using (p)
  where p is not null;
$$;

-- Manpower on the employee roster per stored project value (job codes are
-- turned into project names in the app): HSE team vs everyone else.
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
  from employees
  where project is not null
  group by project;
$$;

grant execute on function public.live_project_totals() to authenticated;
grant execute on function public.live_manpower() to authenticated;
