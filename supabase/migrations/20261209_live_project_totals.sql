-- Per-project totals for the live TV screen (/live, site view).
-- SECURITY INVOKER: each table's own RLS still decides what the caller can read.
create or replace function public.live_project_totals()
returns table (project_name text, observations bigint, good_practices bigint, incidents bigint, safe_hours numeric)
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
    -- LSR violations are counted on their own elsewhere; incidents here are the events.
    select project_name p, count(*) n from incidents
    where coalesce(incident_category, '') <> 'LSR Violation'
    group by 1
  ),
  w as (select project_name p, sum(total_safe_work_hours) h from weekly_kpi_records group by 1),
  d as (
    select project_name p,
           sum(case when values->>'totalSafeWorkHours' ~ '^[0-9]+(\.[0-9]+)?$' then (values->>'totalSafeWorkHours')::numeric else 0 end) h
    from daily_kpi_records group by 1
  )
  select p, coalesce(o.obs, 0), coalesce(o.gp, 0), coalesce(i.n, 0), coalesce(w.h, 0) + coalesce(d.h, 0)
  from o full join i using (p) full join w using (p) full join d using (p)
  where p is not null;
$$;

grant execute on function public.live_project_totals() to authenticated;
