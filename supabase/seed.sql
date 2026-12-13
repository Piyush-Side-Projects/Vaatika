-- Local development seed (`supabase db reset`). Never run against production.
-- Sign in locally as demo@vaatika.local; the magic link arrives at http://localhost:54324.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values ('00000000-0000-4000-8000-00000000d3e0', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'demo@vaatika.local', '', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}')
on conflict (id) do nothing;

insert into public.gardens (id, name, owner_id, place_name, latitude, longitude)
values ('10000000-0000-4000-8000-00000000d3e0', 'Demo terrace', '00000000-0000-4000-8000-00000000d3e0', 'Jaipur, Rajasthan, India', 26.9124, 75.7873);

insert into public.zones (id, garden_id, name, width, length) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000d3e0', 'East parapet', 3, 6),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-00000000d3e0', 'Water-tank corner', 2, 2);

insert into public.plants (id, garden_id, zone_id, name, species_name, catalog_id, variety, stage, planted_on, pot_litres, sunlight, x_m, y_m) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000d3e0', '20000000-0000-4000-8000-000000000001', 'Anaar', 'Pomegranate', 'pomegranate', 'Bhagwa', 'Fruiting', '2024-03-12', 45, 'Full sun', 0.5, 0.6),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-00000000d3e0', '20000000-0000-4000-8000-000000000001', 'Kagzi nimbu', 'Lemon', 'lemon', null, 'Flowering', '2023-08-02', 40, 'Full sun', 1.4, 0.6),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-00000000d3e0', '20000000-0000-4000-8000-000000000002', 'Tulsi', 'Holy basil', 'tulsi', null, 'Vegetative', '2025-06-20', 6, 'Full sun', null, null);

insert into public.inventory (id, garden_id, name, unit, quantity, category, low_stock) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-00000000d3e0', 'Vermicompost', 'kg', 4.5, 'Fertilizers', 1),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-00000000d3e0', 'Neem oil', 'ml', 250, 'Pesticides', 50);

insert into public.purchases (garden_id, description, category, amount, purchased_on, product_id, quantity) values
  ('10000000-0000-4000-8000-00000000d3e0', 'Vermicompost', 'Fertilizers', 250, current_date - 20, '40000000-0000-4000-8000-000000000001', 5),
  ('10000000-0000-4000-8000-00000000d3e0', 'Neem oil', 'Pesticides', 180, current_date - 20, '40000000-0000-4000-8000-000000000002', 250);

insert into public.care_activities (garden_id, plant_id, activity, performed_on, performed_by, notes, product_id, quantity, unit) values
  ('10000000-0000-4000-8000-00000000d3e0', '30000000-0000-4000-8000-000000000001', 'Water', current_date - 1, '00000000-0000-4000-8000-00000000d3e0', '', null, null, null),
  ('10000000-0000-4000-8000-00000000d3e0', '30000000-0000-4000-8000-000000000001', 'Fertilize', current_date - 10, '00000000-0000-4000-8000-00000000d3e0', 'Top dressed', '40000000-0000-4000-8000-000000000001', 0.5, 'kg');

insert into public.care_rules (garden_id, plant_id, activity, interval_days, start_on) values
  ('10000000-0000-4000-8000-00000000d3e0', '30000000-0000-4000-8000-000000000001', 'Water', 3, current_date - 30),
  ('10000000-0000-4000-8000-00000000d3e0', '30000000-0000-4000-8000-000000000003', 'Water', 1, current_date - 30);
