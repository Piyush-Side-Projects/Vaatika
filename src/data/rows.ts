// Maps the in-memory Garden to database table rows (D1) and back, and computes the
// minimal change set between two snapshots. Pure functions, no network access.
import { ARCHIVED_NOTE, type Garden, type Photo, type Plant, type Product } from '../model.ts';

export const TABLES = [
  'zones',
  'plants',
  'inventory',
  'purchases',
  'care_rules',
  'care_skips',
  'care_activities',
  'garden_observations',
  'sowings',
  'stock_movements',
  'plant_photos',
] as const;
export type Table = (typeof TABLES)[number];
export type Row = Record<string, string | number | boolean | null>;
export type Rows = Record<Table, Row[]>;
export type ChangeSet = { upsert: Partial<Record<Table, Row[]>>; delete: Partial<Record<Table, string[]>> };

const n = <T>(v: T | undefined | ''): T | null => (v === undefined || v === '' ? null : v);
const num = (v: unknown): number | undefined => (v === null || v === undefined ? undefined : Number(v));
const str = (v: unknown): string | undefined => (v === null || v === undefined ? undefined : String(v));

export function toRows(g: Garden, gardenId: string): Rows {
  const garden_id = gardenId;
  return {
    zones: g.zones.map((z) => ({ id: z.id, garden_id, name: z.name, width: z.width, length: z.length })),
    plants: g.plants.map((p) => ({
      id: p.id,
      garden_id,
      zone_id: p.zoneId,
      name: p.name,
      species_name: p.species,
      catalog_id: n(p.catalogId),
      variety: n(p.variety),
      stage: p.stage,
      planted_on: n(p.plantedOn),
      pot_litres: n(p.potLitres),
      pot_diameter_cm: n(p.potDiameter),
      soil_ph: n(p.soilPh),
      soil_mix: n(p.soilMix),
      sunlight: n(p.sunlight),
      notes: n(p.notes),
      x_m: n(p.x),
      y_m: n(p.y),
      died_on: n(p.diedOn),
      death_note: n(p.deathNote),
    })),
    inventory: g.products.map((p) => ({
      id: p.id,
      garden_id,
      name: p.name,
      unit: p.unit,
      quantity: p.quantity,
      category: p.category || 'Other',
      expiry: n(p.expiry),
      low_stock: p.lowStock ?? 0,
      retired_on: n(p.retiredOn),
      retired_reason: n(p.retiredReason),
      retired_note: n(p.retiredNote),
    })),
    purchases: g.expenses.map((e) => ({
      id: e.id,
      garden_id,
      description: e.description,
      category: e.category,
      amount: e.amount,
      purchased_on: e.date,
      product_id: n(e.productId),
      plant_id: n(e.plantId),
      quantity: n(e.quantity),
    })),
    care_rules: (g.careRules || []).map((r) => ({
      id: r.id,
      garden_id,
      plant_id: r.plantId,
      activity: r.activity,
      interval_days: r.intervalDays,
      start_on: r.startOn,
      product_id: n(r.productId),
    })),
    care_skips: (g.careSkips || []).map((key) => {
      const at = key.lastIndexOf(':');
      return { garden_id, rule_id: key.slice(0, at), due_on: key.slice(at + 1) };
    }),
    care_activities: g.care.map((c) => ({
      id: c.id,
      garden_id,
      plant_id: c.plantId,
      activity: c.activity,
      performed_on: c.date,
      notes: c.notes || '',
      product_id: n(c.productId),
      quantity: n(c.quantity),
      unit: n(c.unit),
      batch_id: n(c.batchId),
    })),
    garden_observations: (g.observations || []).map((o) => ({
      id: o.id,
      garden_id,
      plant_id: n(o.plantId),
      recorded_on: o.date,
      kind: o.kind,
      notes: o.notes || '',
      height_cm: n(o.height),
      canopy_cm: n(o.canopy),
      weight_kg: n(o.weight),
      fruit_count: n(o.count),
    })),
    sowings: (g.sowings || []).map((s) => ({
      id: s.id,
      garden_id,
      product_id: s.productId,
      recorded_on: s.date,
      sown: s.sown,
      germinated: s.germinated,
      notes: s.notes || '',
    })),
    stock_movements: (g.stock || []).map((s) => ({
      id: s.id,
      garden_id,
      product_id: s.productId,
      delta: s.delta,
      unit: s.unit,
      reason: s.reason,
      recorded_on: s.date,
      reference_id: n(s.referenceId),
      note: n(s.note),
    })),
    plant_photos: g.plants.flatMap((p) =>
      (p.photos || [])
        .filter((ph): ph is Photo & { id: string; path: string } => !!ph.path && !!ph.id)
        .map((ph) => ({ id: ph.id, garden_id, plant_id: p.id, object_path: ph.path, taken_on: ph.date })),
    ),
  };
}

const byDate = <T extends { date: string }>(a: T, b: T) => a.date.localeCompare(b.date);

export function fromRows(r: Rows): Garden {
  const photos = new Map<string, Photo[]>();
  for (const row of r.plant_photos) {
    const list = photos.get(String(row.plant_id)) || [];
    list.push({ id: String(row.id), date: String(row.taken_on), path: String(row.object_path), url: '' });
    photos.set(String(row.plant_id), list);
  }
  return {
    zones: r.zones.map((z) => ({
      id: String(z.id),
      name: String(z.name),
      width: Number(z.width),
      length: Number(z.length),
    })),
    plants: r.plants.map((p): Plant => ({
      id: String(p.id),
      name: String(p.name),
      species: String(p.species_name ?? ''),
      zoneId: String(p.zone_id),
      stage: String(p.stage),
      catalogId: str(p.catalog_id),
      variety: str(p.variety),
      plantedOn: str(p.planted_on),
      potLitres: num(p.pot_litres),
      potDiameter: num(p.pot_diameter_cm),
      soilPh: num(p.soil_ph),
      soilMix: str(p.soil_mix),
      sunlight: str(p.sunlight),
      notes: str(p.notes),
      x: num(p.x_m),
      y: num(p.y_m),
      // A row archived by an older version of the app counts as dead from that day.
      diedOn: str(p.died_on) ?? (p.archived_at ? String(p.archived_at).slice(0, 10) : undefined),
      deathNote: str(p.death_note) ?? (p.archived_at && !p.died_on ? ARCHIVED_NOTE : undefined),
      photos: (photos.get(String(p.id)) || []).sort(byDate),
    })),
    products: r.inventory.map((p) => ({
      id: String(p.id),
      name: String(p.name),
      unit: String(p.unit),
      quantity: Number(p.quantity),
      category: str(p.category),
      expiry: str(p.expiry),
      lowStock: num(p.low_stock),
      retiredOn: str(p.retired_on),
      retiredReason: str(p.retired_reason) as Product['retiredReason'],
      retiredNote: str(p.retired_note),
      // Rows saved before "Equipment" was renamed.
      ...(p.category === 'Equipment' ? { category: 'Tools' } : {}),
    })),
    expenses: r.purchases
      .map((e) => ({
        id: String(e.id),
        description: String(e.description),
        category: String(e.category),
        amount: Number(e.amount),
        date: String(e.purchased_on),
        productId: str(e.product_id),
        plantId: str(e.plant_id),
        quantity: num(e.quantity),
      }))
      .sort(byDate),
    care: r.care_activities
      .map((c) => ({
        id: String(c.id),
        plantId: String(c.plant_id),
        activity: String(c.activity),
        date: String(c.performed_on),
        notes: String(c.notes ?? ''),
        productId: str(c.product_id),
        quantity: num(c.quantity),
        unit: str(c.unit),
        batchId: str(c.batch_id),
      }))
      .sort(byDate),
    careRules: r.care_rules.map((c) => ({
      id: String(c.id),
      plantId: String(c.plant_id),
      activity: String(c.activity),
      intervalDays: Number(c.interval_days),
      startOn: String(c.start_on),
      productId: str(c.product_id),
    })),
    careSkips: r.care_skips.map((s) => `${s.rule_id}:${s.due_on}`),
    observations: r.garden_observations
      .map((o) => ({
        id: String(o.id),
        plantId: str(o.plant_id),
        date: String(o.recorded_on),
        kind: String(o.kind) as 'Growth' | 'Harvest' | 'Pest' | 'Diary',
        notes: String(o.notes ?? ''),
        height: num(o.height_cm),
        canopy: num(o.canopy_cm),
        weight: num(o.weight_kg),
        count: num(o.fruit_count),
      }))
      .sort(byDate),
    sowings: r.sowings
      .map((s) => ({
        id: String(s.id),
        productId: String(s.product_id),
        date: String(s.recorded_on),
        sown: Number(s.sown),
        germinated: Number(s.germinated),
        notes: String(s.notes ?? ''),
      }))
      .sort(byDate),
    stock: r.stock_movements
      .map((s) => ({
        id: String(s.id),
        productId: String(s.product_id),
        delta: Number(s.delta),
        unit: String(s.unit),
        reason: String(s.reason),
        date: String(s.recorded_on),
        referenceId: str(s.reference_id),
        note: str(s.note),
      }))
      .sort(byDate),
  };
}

const keyOf = (table: Table, row: Row) =>
  table === 'care_skips' ? `${row.rule_id}:${row.due_on}` : String(row.id);

/** Rows to upsert and ids to delete so that `before` becomes `after`. */
export function diff(before: Rows, after: Rows): ChangeSet {
  const changes: ChangeSet = { upsert: {}, delete: {} };
  for (const table of TABLES) {
    const old = new Map(before[table].map((r) => [keyOf(table, r), JSON.stringify(r)]));
    const next = new Set<string>();
    const upserts = after[table].filter((r) => {
      const key = keyOf(table, r);
      next.add(key);
      return old.get(key) !== JSON.stringify(r);
    });
    if (upserts.length) changes.upsert[table] = upserts;
    // Skips are removed with their rule (on delete cascade), never on their own.
    const removed = table === 'care_skips' ? [] : [...old.keys()].filter((k) => !next.has(k));
    if (removed.length) changes.delete[table] = removed;
  }
  return changes;
}

export const isEmpty = (c: ChangeSet) => !Object.keys(c.upsert).length && !Object.keys(c.delete).length;
