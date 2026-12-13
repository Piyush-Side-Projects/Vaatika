begin;
alter table public.plants add column variety text, add column pot_diameter_cm numeric check(pot_diameter_cm>0), add column soil_mix text, add column sunlight text, add column notes text;
create table public.plant_photos(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,plant_id uuid not null,object_path text not null,recorded_at timestamptz not null default now(),foreign key(garden_id,plant_id) references public.plants(garden_id,id));
alter table public.plant_photos enable row level security;
create policy photo_read on public.plant_photos for select to authenticated using(public.garden_access(garden_id));
create policy photo_write on public.plant_photos for all to authenticated using(public.garden_access(garden_id,true)) with check(public.garden_access(garden_id,true));
commit;
