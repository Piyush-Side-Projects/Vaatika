-- Align the schema with the app's data model and add an atomic sync entry point.
-- Nothing before this migration has been applied to a hosted project yet, so the
-- unused tables it drops hold no data.
begin;

-- Garden settings used for weather-based advice.
alter table public.gardens
  add column place_name text,
  add column latitude numeric check (latitude between -90 and 90),
  add column longitude numeric check (longitude between -180 and 180),
  add column timezone text not null default 'Asia/Kolkata';

create policy garden_delete on public.gardens for delete to authenticated using (owner_id = auth.uid());

-- Plants keep a free-text species and an optional link to the bundled plant catalogue.
alter table public.plants
  add column species_name text not null default '',
  add column catalog_id text,
  add column created_at timestamptz not null default now();

-- Care records carry their own product usage, for any activity (sprays as well as fertilizer).
drop function public.record_bulk_care(uuid, uuid[], text, text, uuid, numeric);
drop table public.fertilizer_applications;
alter table public.care_activities
  add column performed_on date not null default current_date,
  add column product_id uuid,
  add column quantity numeric check (quantity > 0),
  add column unit text,
  add constraint care_activity_kind check (activity in ('Water', 'Fertilize', 'Prune', 'Spray', 'Repot')),
  add constraint care_product_dose check (product_id is null or quantity is not null),
  add constraint care_activities_product_fk foreign key (garden_id, product_id) references public.inventory (garden_id, id);
create policy write_garden on public.care_activities for all to authenticated
  using (public.garden_access(garden_id, true)) with check (public.garden_access(garden_id, true));

-- The app writes stock movements itself (purchase, care, sowing), so the audit trigger would double count.
drop trigger inventory_audit on public.inventory;
drop function public.audit_stock();
alter table public.stock_movements
  add column recorded_on date not null default current_date,
  add column reference_id uuid;
create policy stock_write on public.stock_movements for all to authenticated
  using (public.garden_access(garden_id, true)) with check (public.garden_access(garden_id, true));

-- One observation table for growth, harvest, pest and diary records.
drop table public.growth_records;
drop table public.harvest_records;
alter table public.garden_observations
  drop constraint garden_observations_kind_check,
  drop constraint garden_observations_notes_check,
  alter column notes set default '',
  add column height_cm numeric check (height_cm >= 0),
  add column canopy_cm numeric check (canopy_cm >= 0),
  add column weight_kg numeric check (weight_kg >= 0),
  add column fruit_count integer check (fruit_count >= 0),
  add constraint garden_observations_kind_check check (kind in ('Growth', 'Harvest', 'Pest', 'Diary')),
  add constraint garden_observations_detail_check check (
    (kind = 'Growth' and (height_cm is not null or canopy_cm is not null))
    or (kind = 'Harvest' and (coalesce(weight_kg, 0) > 0 or coalesce(fruit_count, 0) > 0))
    or (kind in ('Pest', 'Diary') and length(trim(notes)) > 0)
  );

alter table public.plant_photos add column taken_on date not null default current_date;

create index on public.plant_photos (garden_id);
create index on public.stock_movements (garden_id);
create index on public.care_rules (garden_id);
create index on public.care_skips (garden_id);
create index on public.garden_observations (garden_id);
create index on public.sowings (garden_id);
create index on public.care_activities (garden_id, plant_id, performed_on desc);

-- Apply a batch of upserts and deletes in one transaction. SECURITY INVOKER, so
-- row level security still decides what the caller may touch.
create function public.apply_garden_changes(g uuid, changes jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  ordered text[] := array['zones', 'plants', 'inventory', 'purchases', 'care_rules', 'care_skips',
    'care_activities', 'garden_observations', 'sowings', 'stock_movements', 'plant_photos'];
  t text;
  batch jsonb;
  cols text;
  updates text;
begin
  if not public.garden_access(g, true) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if jsonb_typeof(changes) is distinct from 'object' then
    raise exception 'Invalid change set';
  end if;

  for i in reverse array_length(ordered, 1)..1 loop
    t := ordered[i];
    batch := changes -> 'delete' -> t;
    if batch is null or jsonb_array_length(batch) = 0 then continue; end if;
    if t = 'care_skips' then raise exception 'Skips are removed with their rule'; end if;
    execute format('delete from public.%I where garden_id = $1 and id in (select value::uuid from jsonb_array_elements_text($2))', t)
      using g, batch;
  end loop;

  foreach t in array ordered loop
    batch := changes -> 'upsert' -> t;
    if batch is null or jsonb_array_length(batch) = 0 then continue; end if;
    if exists (select 1 from jsonb_array_elements(batch) r where r ->> 'garden_id' is distinct from g::text) then
      raise exception 'Row belongs to another garden';
    end if;
    select string_agg(quote_ident(k), ', ' order by k),
           string_agg(format('%1$I = excluded.%1$I', k), ', ' order by k)
      into cols, updates
      from (select distinct jsonb_object_keys(r) k from jsonb_array_elements(batch) r) keys;
    if t = 'care_skips' then
      execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict (rule_id, due_on) do nothing',
        t, cols, cols, t) using batch;
    else
      execute format('insert into public.%I as cur (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict (id) do update set %s where cur.garden_id = excluded.garden_id',
        t, cols, cols, t, updates) using batch;
    end if;
  end loop;
end $$;
revoke all on function public.apply_garden_changes(uuid, jsonb) from public;
grant execute on function public.apply_garden_changes(uuid, jsonb) to authenticated;

-- Private photo bucket, one folder per garden: <garden_id>/<photo_id>.jpg
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('plant-photos', 'plant-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
      on conflict (id) do nothing;
    execute $p$create policy plant_photo_read on storage.objects for select to authenticated
      using (bucket_id = 'plant-photos' and public.garden_access(((storage.foldername(name))[1])::uuid))$p$;
    execute $p$create policy plant_photo_write on storage.objects for insert to authenticated
      with check (bucket_id = 'plant-photos' and public.garden_access(((storage.foldername(name))[1])::uuid, true))$p$;
    execute $p$create policy plant_photo_delete on storage.objects for delete to authenticated
      using (bucket_id = 'plant-photos' and public.garden_access(((storage.foldername(name))[1])::uuid, true))$p$;
  end if;
end $$;

commit;
