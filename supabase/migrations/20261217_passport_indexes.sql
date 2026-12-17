create index if not exists ppe_records_employee_id_idx on public.ppe_records(employee_id);
create index if not exists disciplinary_records_employee_id_idx on public.disciplinary_records(employee_id);
create index if not exists disciplinary_records_date_idx on public.disciplinary_records(date desc);
