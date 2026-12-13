-- Vaatika schema for Cloudflare D1 (SQLite). Translated from the earlier Postgres
-- design: one row per record, every table scoped by garden_id. Ids are UUID text,
-- dates are ISO text (YYYY-MM-DD), timestamps ISO 8601 text.
-- Applied automatically by the Worker on its first request (see worker/migrate.ts),
-- or by hand with `npx wrangler d1 migrations apply DB --remote`.
-- Keep exactly one statement per `;` at the end of a line: the Worker splits on that.

CREATE TABLE gardens (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  place_name TEXT,
  latitude REAL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL CHECK (longitude BETWEEN -180 AND 180),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE zones (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  width REAL NOT NULL CHECK (width > 0),
  length REAL NOT NULL CHECK (length > 0)
);

CREATE TABLE plants (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  zone_id TEXT NOT NULL REFERENCES zones(id),
  name TEXT NOT NULL,
  species_name TEXT NOT NULL DEFAULT '',
  catalog_id TEXT,
  variety TEXT,
  stage TEXT NOT NULL DEFAULT 'Unknown',
  planted_on TEXT,
  pot_litres REAL CHECK (pot_litres > 0),
  pot_diameter_cm REAL CHECK (pot_diameter_cm > 0),
  soil_ph REAL CHECK (soil_ph BETWEEN 0 AND 14),
  soil_mix TEXT,
  sunlight TEXT,
  notes TEXT,
  x_m REAL,
  y_m REAL,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK ((x_m IS NULL AND y_m IS NULL) OR (x_m IS NOT NULL AND y_m IS NOT NULL AND x_m >= 0 AND y_m >= 0))
);

CREATE TABLE inventory (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity >= 0),
  category TEXT NOT NULL DEFAULT 'Other',
  expiry TEXT,
  low_stock REAL NOT NULL DEFAULT 0 CHECK (low_stock >= 0)
);

CREATE TABLE purchases (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES inventory(id),
  plant_id TEXT REFERENCES plants(id),
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount >= 0),
  purchased_on TEXT NOT NULL,
  quantity REAL CHECK (quantity > 0)
);

CREATE TABLE care_rules (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  plant_id TEXT NOT NULL REFERENCES plants(id),
  activity TEXT NOT NULL CHECK (activity IN ('Water', 'Fertilize', 'Prune', 'Spray', 'Repot')),
  interval_days INTEGER NOT NULL CHECK (interval_days BETWEEN 1 AND 365),
  start_on TEXT NOT NULL,
  product_id TEXT REFERENCES inventory(id),
  CHECK (activity <> 'Fertilize' OR product_id IS NOT NULL)
);

CREATE TABLE care_skips (
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  rule_id TEXT NOT NULL REFERENCES care_rules(id) ON DELETE CASCADE,
  due_on TEXT NOT NULL,
  PRIMARY KEY (rule_id, due_on)
);

CREATE TABLE care_activities (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  plant_id TEXT NOT NULL REFERENCES plants(id),
  activity TEXT NOT NULL CHECK (activity IN ('Water', 'Fertilize', 'Prune', 'Spray', 'Repot')),
  performed_on TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  product_id TEXT REFERENCES inventory(id),
  quantity REAL CHECK (quantity > 0),
  unit TEXT,
  CHECK (product_id IS NULL OR quantity IS NOT NULL)
);

CREATE TABLE garden_observations (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  plant_id TEXT REFERENCES plants(id),
  recorded_on TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('Growth', 'Harvest', 'Pest', 'Diary')),
  notes TEXT NOT NULL DEFAULT '',
  height_cm REAL CHECK (height_cm >= 0),
  canopy_cm REAL CHECK (canopy_cm >= 0),
  weight_kg REAL CHECK (weight_kg >= 0),
  fruit_count INTEGER CHECK (fruit_count >= 0),
  CHECK (kind = 'Diary' OR plant_id IS NOT NULL),
  CHECK (
    (kind = 'Growth' AND (height_cm IS NOT NULL OR canopy_cm IS NOT NULL))
    OR (kind = 'Harvest' AND (coalesce(weight_kg, 0) > 0 OR coalesce(fruit_count, 0) > 0))
    OR (kind IN ('Pest', 'Diary') AND length(trim(notes)) > 0)
  )
);

CREATE TABLE sowings (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES inventory(id),
  recorded_on TEXT NOT NULL,
  sown INTEGER NOT NULL CHECK (sown > 0),
  germinated INTEGER NOT NULL DEFAULT 0 CHECK (germinated BETWEEN 0 AND sown),
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES inventory(id),
  delta REAL NOT NULL CHECK (delta <> 0),
  unit TEXT NOT NULL,
  reason TEXT NOT NULL,
  recorded_on TEXT NOT NULL,
  reference_id TEXT
);

CREATE TABLE plant_photos (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  plant_id TEXT NOT NULL REFERENCES plants(id),
  object_path TEXT NOT NULL UNIQUE,
  taken_on TEXT NOT NULL
);

-- Failed sign-in attempts, for rate limiting. Old rows are pruned on each attempt.
CREATE TABLE login_attempts (
  ip TEXT NOT NULL,
  attempted_at INTEGER NOT NULL
);

CREATE INDEX zones_garden ON zones (garden_id);
CREATE INDEX plants_garden ON plants (garden_id);
CREATE INDEX inventory_garden ON inventory (garden_id);
CREATE INDEX purchases_garden ON purchases (garden_id);
CREATE INDEX care_rules_garden ON care_rules (garden_id);
CREATE INDEX care_skips_garden ON care_skips (garden_id);
CREATE INDEX care_activities_garden ON care_activities (garden_id, plant_id, performed_on);
CREATE INDEX garden_observations_garden ON garden_observations (garden_id);
CREATE INDEX sowings_garden ON sowings (garden_id);
CREATE INDEX stock_movements_garden ON stock_movements (garden_id);
CREATE INDEX plant_photos_garden ON plant_photos (garden_id);
CREATE INDEX login_attempts_ip ON login_attempts (ip, attempted_at);
