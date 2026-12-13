begin;
create table public.gardens(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name))>0), owner_id uuid not null references auth.users(id), created_at timestamptz not null default now());
create table public.garden_members(garden_id uuid references public.gardens on delete cascade,user_id uuid references auth.users on delete cascade,role text not null check(role in ('editor','viewer')),primary key(garden_id,user_id));
create function public.garden_access(g uuid, write_access boolean default false) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.gardens where id=g and owner_id=auth.uid()) or exists(select 1 from public.garden_members where garden_id=g and user_id=auth.uid() and (not write_access or role='editor')) $$;
revoke all on function public.garden_access(uuid,boolean) from public;
grant execute on function public.garden_access(uuid,boolean) to authenticated;
alter table public.gardens enable row level security;
create policy garden_read on public.gardens for select to authenticated using(public.garden_access(id));
create policy garden_create on public.gardens for insert to authenticated with check(owner_id=auth.uid());
create policy garden_update on public.gardens for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
alter table public.garden_members enable row level security;
create policy member_read on public.garden_members for select to authenticated using(public.garden_access(garden_id));
create policy member_manage on public.garden_members for all to authenticated using(exists(select 1 from public.gardens g where g.id=garden_id and g.owner_id=auth.uid())) with check(exists(select 1 from public.gardens g where g.id=garden_id and g.owner_id=auth.uid()));
create table public.zones(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,name text not null,width numeric not null check(width>0),length numeric not null check(length>0),unique(garden_id,id));
create table public.species(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,name text not null,care_rules jsonb not null default '{}',unique(garden_id,id));
create table public.plants(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,zone_id uuid not null,species_id uuid,name text not null,stage text not null default 'Unknown',planted_on date,pot_litres numeric check(pot_litres>0),soil_ph numeric check(soil_ph between 0 and 14),archived_at timestamptz,unique(garden_id,id),foreign key(garden_id,zone_id) references public.zones(garden_id,id),foreign key(garden_id,species_id) references public.species(garden_id,id));
create table public.inventory(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,name text not null,unit text not null,quantity numeric not null check(quantity>=0),expiry date,unique(garden_id,id));
create table public.purchases(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,product_id uuid,plant_id uuid,description text not null,category text not null,amount numeric(14,2) not null check(amount>=0),purchased_on date not null,foreign key(garden_id,product_id) references public.inventory(garden_id,id),foreign key(garden_id,plant_id) references public.plants(garden_id,id));
create table public.care_activities(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,plant_id uuid not null,activity text not null,performed_at timestamptz not null default now(),performed_by uuid not null default auth.uid() references auth.users,notes text not null default '',unique(garden_id,id),foreign key(garden_id,plant_id) references public.plants(garden_id,id));
create table public.fertilizer_applications(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,care_id uuid not null,product_id uuid not null,quantity numeric not null check(quantity>0),unit text not null,method text,dilution text,unique(care_id),foreign key(garden_id,care_id) references public.care_activities(garden_id,id),foreign key(garden_id,product_id) references public.inventory(garden_id,id));
create table public.care_schedules(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,plant_id uuid not null,activity text not null,due_on date not null,status text not null default 'review' check(status in ('review','pending','completed','skipped')),reason text not null,unique(garden_id,id),foreign key(garden_id,plant_id) references public.plants(garden_id,id));
create table public.growth_records(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,plant_id uuid not null,recorded_on date not null,height_cm numeric check(height_cm>=0),canopy_cm numeric check(canopy_cm>=0),notes text,foreign key(garden_id,plant_id) references public.plants(garden_id,id));
create table public.harvest_records(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,plant_id uuid not null,harvested_on date not null,weight_kg numeric check(weight_kg>=0),fruit_count integer check(fruit_count>=0),foreign key(garden_id,plant_id) references public.plants(garden_id,id));
create table public.notifications(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,schedule_id uuid not null,user_id uuid not null references auth.users,deliver_at timestamptz not null,delivered_at timestamptz,foreign key(garden_id,schedule_id) references public.care_schedules(garden_id,id));
do $$ declare t text; begin foreach t in array array['zones','species','plants','inventory','purchases','care_activities','fertilizer_applications','care_schedules','growth_records','harvest_records'] loop execute format('alter table public.%I enable row level security',t); execute format('create policy read_garden on public.%I for select to authenticated using(public.garden_access(garden_id))',t); if t not in ('care_activities','fertilizer_applications') then execute format('create policy write_garden on public.%I for all to authenticated using(public.garden_access(garden_id,true)) with check(public.garden_access(garden_id,true))',t); end if; execute format('create index on public.%I(garden_id)',t); end loop; end $$;
alter table public.notifications enable row level security;
create policy own_notifications on public.notifications for select to authenticated using(user_id=auth.uid() and public.garden_access(garden_id));
create function public.record_bulk_care(g uuid, plant_ids uuid[], action text, note text default '', product uuid default null, dose numeric default null) returns void language plpgsql security definer set search_path='' as $$
declare p uuid; c uuid; n integer; stock public.inventory%rowtype;
begin
 if not public.garden_access(g,true) then raise exception 'Access denied'; end if;
 select count(distinct x) into n from unnest(plant_ids) x;
 if n=0 or n is null or exists(select 1 from unnest(plant_ids) x where x is null or not exists(select 1 from public.plants where id=x and garden_id=g and archived_at is null)) then raise exception 'Invalid plants'; end if;
 if action not in ('Water','Fertilize','Prune','Spray','Repot') or action is null then raise exception 'Invalid activity'; end if;
 if action='Fertilize' and product is null then raise exception 'Product required'; end if;
 if product is not null then
 if action<>'Fertilize' then raise exception 'Product tracking currently supports fertilizer only'; end if;
 select * into stock from public.inventory where id=product and garden_id=g for update;
 if not found or dose is null or dose<=0 or dose='NaN'::numeric or stock.quantity<dose*n then raise exception 'Invalid dose or insufficient stock'; end if;
 update public.inventory set quantity=quantity-dose*n where id=product and garden_id=g;
 end if;
 for p in select distinct x from unnest(plant_ids) x loop
 insert into public.care_activities(garden_id,plant_id,activity,performed_by,notes) values(g,p,action,auth.uid(),coalesce(note,'')) returning id into c;
 if product is not null then insert into public.fertilizer_applications(garden_id,care_id,product_id,quantity,unit) values(g,c,product,dose,stock.unit); end if;
 end loop;
end $$;
revoke all on function public.record_bulk_care(uuid,uuid[],text,text,uuid,numeric) from public;
grant execute on function public.record_bulk_care(uuid,uuid[],text,text,uuid,numeric) to authenticated;
commit;
