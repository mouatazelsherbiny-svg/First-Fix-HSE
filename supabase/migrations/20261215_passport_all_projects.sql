-- HSE Passport pages are open to everyone for every project (the other pages stay "own project only").
alter policy "own project only" on public.employees using (true);
alter policy "own project only" on public.ppe_passport using (true);
alter policy "own project only" on public.ppe_records using (true);
alter policy "own project only" on public.hse_training_records using (true);
alter policy "own project only" on public.disciplinary_records using (true);
