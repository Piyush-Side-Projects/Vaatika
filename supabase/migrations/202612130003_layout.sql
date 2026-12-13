begin;
alter table public.plants add column x_m numeric,add column y_m numeric,add constraint paired_coordinates check((x_m is null and y_m is null) or (x_m is not null and y_m is not null and x_m>=0 and y_m>=0));
commit;
