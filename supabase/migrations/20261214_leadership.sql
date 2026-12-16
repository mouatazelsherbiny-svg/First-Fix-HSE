-- HSE Leadership block on the Dashboard: texts editable only by the people listed in leadership_editors.
create table if not exists public.leadership_editors (user_id uuid primary key references public.profiles(id) on delete cascade);
create table if not exists public.leadership_members (
  id text primary key, name text not null, title text not null, focus text not null, about text not null, updated_at timestamptz default now()
);
alter table public.leadership_editors enable row level security;
alter table public.leadership_members enable row level security;
create policy "see own editor row" on public.leadership_editors for select to authenticated using (user_id = auth.uid());
create policy "everyone reads leadership" on public.leadership_members for select to authenticated using (true);
create policy "editors update leadership" on public.leadership_members for update to authenticated
  using (exists (select 1 from public.leadership_editors e where e.user_id = auth.uid()))
  with check (exists (select 1 from public.leadership_editors e where e.user_id = auth.uid()));
insert into public.leadership_editors values ('0ba18b46-70d5-423f-a71a-2cb48b064f83') on conflict do nothing;
insert into public.leadership_members (id,name,title,focus,about) values
('rabih','Rabih El Chaar','HSSE Director','Strategy & Leadership','Leads the HSSE strategy across every region and sets the standard that everyone goes home safe, every day.'),
('soheb','Soheb Fessl Alhassan','Regional HSE Manager','Performance','Drives HSE performance across all projects, aligning every site team with one standard and clear targets.'),
('rasha','Rasha Issam Al Souki','HSE Coordinator','Documentation','Keeps HSE records, reports and documents accurate and on time, so every decision rests on reliable information.'),
('moataz','Moataz Ahmed Elsherbiny','HSE Data Analysis Manager','Data & Digital','Builds the department''s digital HSE systems and turns site data into dashboards and insights that guide action.'),
('arshad','Arshad Hussain Pathan','HSE Training Manager','Training','Plans and delivers HSE training on every site — from induction to specialist certification — building a competent workforce.'),
('robert','Robert Jayson Maglonzo','HSE Coordinator / Team Leader','Coordination','Leads the coordination team, keeping reports, permits and project records organised and consistent across projects.'),
('khalid','Khalid Turki M Alharthi','Security & Compliance Manager','Compliance','Oversees site security and regulatory compliance, making sure every project meets legal and client requirements.')
on conflict do nothing;
