begin;
alter table public.inventory add column category text not null default 'Other',add column low_stock numeric not null default 0 check(low_stock>=0);
alter table public.purchases add column quantity numeric check(quantity>0);
create table public.stock_movements(id uuid primary key default gen_random_uuid(),garden_id uuid not null references public.gardens on delete cascade,product_id uuid not null,delta numeric not null check(delta<>0),unit text not null,reason text not null,recorded_at timestamptz not null default now(),foreign key(garden_id,product_id) references public.inventory(garden_id,id));
alter table public.stock_movements enable row level security;
create policy stock_read on public.stock_movements for select to authenticated using(public.garden_access(garden_id));
create function public.audit_stock() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if tg_op='INSERT' then if new.quantity<>0 then insert into public.stock_movements(garden_id,product_id,delta,unit,reason) values(new.garden_id,new.id,new.quantity,new.unit,'Opening balance');end if;
 elsif new.quantity<>old.quantity then insert into public.stock_movements(garden_id,product_id,delta,unit,reason) values(new.garden_id,new.id,new.quantity-old.quantity,new.unit,'Stock change');end if;return new;end $$;
create trigger inventory_audit after insert or update of quantity on public.inventory for each row execute function public.audit_stock();
commit;
