-- Tips of the day (Training): editable by the people in tips_editor_emails (Training Manager).
create table if not exists public.tips_editor_emails (email text primary key);
create table if not exists public.training_tips (
  id uuid primary key default gen_random_uuid(), sort_order int not null default 0,
  topic text not null, title text not null, tip text not null, checks text[] not null default '{}', image text not null default '',
  updated_at timestamptz default now());
create or replace function public.is_tips_editor() returns boolean language sql stable security definer set search_path=public as $$
  select exists (select 1 from public.tips_editor_emails e join public.profiles p on lower(p.email)=e.email
                 where p.id=auth.uid() and p.is_approved and e.email=lower(coalesce(auth.jwt()->>'email','')));
$$;
grant execute on function public.is_tips_editor() to authenticated;
alter table public.tips_editor_emails enable row level security;
alter table public.training_tips enable row level security;
create policy "tips read" on public.training_tips for select to authenticated using (true);
create policy "tips insert" on public.training_tips for insert to authenticated with check (public.is_tips_editor());
create policy "tips update" on public.training_tips for update to authenticated using (public.is_tips_editor()) with check (public.is_tips_editor());
create policy "tips delete" on public.training_tips for delete to authenticated using (public.is_tips_editor());
create policy "dashboard-media tips insert" on storage.objects for insert to authenticated with check (bucket_id='dashboard-media' and name like 'tips/%' and public.is_tips_editor());
create policy "dashboard-media tips update" on storage.objects for update to authenticated using (bucket_id='dashboard-media' and name like 'tips/%' and public.is_tips_editor());
create policy "dashboard-media tips delete" on storage.objects for delete to authenticated using (bucket_id='dashboard-media' and name like 'tips/%' and public.is_tips_editor());
insert into public.tips_editor_emails values ('apathan@firstfix-ksa.com') on conflict do nothing;
insert into public.training_tips (sort_order,topic,title,tip,checks,image) select * from (values

(0,'PPE','Task-specific PPE','Match your PPE to the task, not just the site. Grinding and cutting need a face shield over safety glasses, a leather apron and cut-resistant gloves.',array['Face shield + glasses for grinding and cutting','Helmet chin strap fastened when working at height','Damaged PPE replaced before work starts'],'/brand/tips/ppe.jpg'),
(1,'Working at Height','Green tag first','Only use a scaffold tower with a valid green tag, locked castors and full guardrails with toe boards on the working platform.',array['Inspected and tagged within the last 7 days','Castors locked and outriggers set','Climb inside the frame — never on the outside'],'/brand/tips/work-at-height.jpg'),
(2,'Lifting Operations','Every lift is planned','Work to an approved lift plan: barricade the lift zone, control the load with tag lines and never stand under a suspended load.',array['Operator and rigger certificates valid','Rigging inspected and colour-coded','Lift zone barricaded, banksman in control'],'/brand/tips/lifting.jpg'),
(3,'Housekeeping','Clean as you go','Clear offcuts, rebar and debris at the end of every task — most slips, trips and puncture injuries start with poor housekeeping.',array['Walkways and exits kept clear','Protruding rebar capped','Waste segregated in labelled bins'],'/brand/tips/housekeeping.jpg'),
(4,'Permit to Work','No permit, no work','Read the permit at the work location before you start: confirm the scope, hazards and controls, and that it is signed by the issuer.',array['Permit displayed at the work area','Toolbox talk recorded with the crew','Permit closed out when the work ends'],'/brand/tips/ptw.jpg'),
(5,'Confined Space','Test before you enter','Test the atmosphere (O₂ 19.5–23.5%, LEL, H₂S, CO) before entry and keep ventilating. A trained attendant stays at the entrance at all times.',array['Gas test recorded on the permit','Tripod and rescue plan in place','Entrants and attendant certified'],'/brand/tips/confined-space.jpg'),
(6,'Heat Stress','Drink before you''re thirsty','In hot weather drink a cup of cool water every 15–20 minutes, rest in the shade and respect the midday outdoor work ban (12:00–15:00, 15 June – 15 September).',array['Cool drinking water at every work area','Shaded rest areas available','Watch your team for signs of heat illness'],'/brand/tips/heat-stress.jpg'),
(7,'LOTO','Isolate, lock, try','Before maintenance isolate every energy source, apply your own lock and tag, then try to start the equipment to prove it is dead.',array['One person, one lock, one key','Stored energy released','Isolation points listed on the permit'],'/brand/tips/loto.jpg'),
(8,'Tools & Equipment','Inspect before use','Check power tools before every shift: guards fitted, cables and plugs undamaged and the monthly inspection colour code current.',array['Guard fitted on every grinder','No taped or damaged cables','Correct disc for the tool''s speed'],'/brand/tips/tools.jpg'),
(9,'Near Miss Reporting','A near miss is a free lesson','Report every near miss the same day, so its cause is fixed before it turns into an injury.',array['Make the area safe first','Report it to your supervisor or in the app','Share the lesson at the next toolbox talk'],'/brand/tips/near-miss.jpg')
) v(sort_order,topic,title,tip,checks,image) where not exists (select 1 from public.training_tips);
