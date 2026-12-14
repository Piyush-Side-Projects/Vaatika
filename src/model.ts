export type Zone = { id: string; name: string; width: number; length: number };
export type Plant = {
  id: string;
  name: string;
  species: string;
  zoneId: string;
  stage: string;
  variety?: string;
  plantedOn?: string;
  potLitres?: number;
  potDiameter?: number;
  soilPh?: number;
  soilMix?: string;
  sunlight?: string;
  notes?: string;
  photos?: Photo[];
  /** Set when the plant died (YYYY-MM-DD). A dead plant stays in the ledger as history. */
  diedOn?: string;
  /** Optional cause or note about the death. */
  deathNote?: string;
  /** @deprecated Archive was replaced by Dead. Read only to upgrade old data; see upgradeGarden. */
  archived?: boolean;
  /** @deprecated See archived. */
  archivedAt?: string;
  catalogId?: string;
  x?: number;
  y?: number;
};
/** A plant photo. `path` is set once the image is stored in cloud storage; `url` is what the browser displays. */
export type Photo = { id?: string; date: string; url: string; path?: string };
export type Units = 'metric' | 'imperial';
export type GardenSettings = {
  name: string;
  placeName?: string;
  latitude?: number;
  longitude?: number;
  /** Length units shown in the app. Values are always stored in metric. Default metric. */
  units?: Units;
};
export type Product = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category?: string;
  expiry?: string;
  lowStock?: number;
  /** Set when the item broke, was lost or thrown away; it then leaves the active list. */
  retiredOn?: string;
  retiredReason?: RetireReason;
  retiredNote?: string;
};
export type RetireReason = 'Broken' | 'Lost' | 'Discarded';
export type Expense = {
  id: string;
  description: string;
  category: string;
  amount: number;
  date: string;
  productId?: string;
  plantId?: string;
  quantity?: number;
};
export type Care = {
  id: string;
  plantId: string;
  activity: string;
  date: string;
  productId?: string;
  quantity?: number;
  notes: string;
  unit?: string;
  /** Shared by every record made by one Log care (several plants and/or a product mix). */
  batchId?: string;
};
export type Garden = {
  zones: Zone[];
  plants: Plant[];
  products: Product[];
  expenses: Expense[];
  care: Care[];
  stock?: StockMovement[];
  careRules?: CareRule[];
  careSkips?: string[];
  observations?: Observation[];
  sowings?: Sowing[];
};
export type Observation = {
  id: string;
  plantId?: string;
  date: string;
  kind: 'Growth' | 'Harvest' | 'Pest' | 'Diary';
  height?: number;
  canopy?: number;
  weight?: number;
  count?: number;
  notes: string;
};
export type Sowing = {
  id: string;
  productId: string;
  date: string;
  sown: number;
  germinated: number;
  notes: string;
};
export type CareRule = {
  id: string;
  plantId: string;
  activity: string;
  intervalDays: number;
  startOn: string;
  productId?: string;
};
export type StockMovement = {
  id: string;
  productId: string;
  delta: number;
  unit: string;
  date: string;
  reason: string;
  referenceId?: string;
  note?: string;
};
/** A plant that is still growing (not marked dead). */
export const isAlive = (p: Plant) => !p.diedOn;

/** Note given to plants that were archived before the Dead status existed. */
export const ARCHIVED_NOTE = 'Was archived before Vaatika had a Dead status';

/**
 * Upgrade data saved by older versions: archived plants become dead plants, dated the
 * day they were archived, so they keep their history and can be revived; the old
 * "Equipment" category is now "Tools"; purchases of deleted items are removed.
 */
/** The note older versions added to each product of a mixed feed. */
const COMBINED = / ?·? ?Combined with .*$/;

export function upgradeGarden(g: Garden): Garden {
  let out = g;
  // "Equipment" became "Tools" when tools got their own Mark broken action.
  const tools = <T extends { category?: string }>(x: T): T =>
    x.category === 'Equipment' ? { ...x, category: 'Tools' } : x;
  if (
    g.products.some((p) => p.category === 'Equipment') ||
    g.expenses.some((e) => e.category === 'Equipment')
  )
    out = { ...out, products: out.products.map(tools), expenses: out.expenses.map(tools) };
  // Purchases of items deleted before deleting took their spending with them. A purchase
  // has a quantity; spending entered on its own (a gardener's visit) has none and stays.
  const items = new Set(out.products.map((p) => p.id));
  const orphan = (e: Expense) => e.quantity != null && !(e.productId && items.has(e.productId));
  if (out.expenses.some(orphan)) out = { ...out, expenses: out.expenses.filter((e) => !orphan(e)) };
  // Mixed feeds logged before logs were grouped: one record per plant per product, each with
  // a "Combined with ..." note. Group each such log (same activity, day and note) into one.
  if (out.care.some((c) => !c.batchId && COMBINED.test(c.notes))) {
    const keys = new Map<string, string>();
    out = {
      ...out,
      care: out.care.map((c) => {
        if (c.batchId || !COMBINED.test(c.notes)) return c;
        const notes = c.notes.replace(COMBINED, '');
        const k = [c.activity, c.date, notes].join('|');
        if (!keys.has(k)) keys.set(k, uid());
        return { ...c, notes, batchId: keys.get(k) };
      }),
    };
  }
  if (!g.plants.some((p) => p.archived || p.archivedAt)) return out;
  return {
    ...out,
    plants: out.plants.map((p) => {
      if (!p.archived && !p.archivedAt) return p;
      const { archived, archivedAt, ...rest } = p;
      if (!archived || rest.diedOn) return rest;
      const day = /^\d{4}-\d{2}-\d{2}/.test(archivedAt || '') ? archivedAt!.slice(0, 10) : today();
      return { ...rest, diedOn: day, deathNote: rest.deathNote || ARCHIVED_NOTE };
    }),
  };
}

/** Mark a plant dead on a date, with an optional cause. Its records and reminders are kept. */
export function markDead(g: Garden, id: string, diedOn: string, note = ''): Garden {
  const p = g.plants.find((x) => x.id === id);
  if (!p) throw Error('Plant not found');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(diedOn) || Number.isNaN(Date.parse(diedOn)) || diedOn > today())
    throw Error('Choose a date that is not in the future');
  if (p.plantedOn && diedOn < p.plantedOn) throw Error('That date is before the plant was added');
  const deathNote = note.trim().slice(0, 500) || undefined;
  return { ...g, plants: g.plants.map((x) => (x.id === id ? { ...x, diedOn, deathNote } : x)) };
}

/** Mark a dead plant alive again. */
export function revive(g: Garden, id: string): Garden {
  return {
    ...g,
    plants: g.plants.map((x) => (x.id === id ? { ...x, diedOn: undefined, deathNote: undefined } : x)),
  };
}

export const empty: Garden = { zones: [], plants: [], products: [], expenses: [], care: [] };
export const uid = () => crypto.randomUUID();
export const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export function recordCare(
  g: Garden,
  ids: string[],
  activity: string,
  notes: string,
  productId?: string,
  quantity?: number | Record<string, number>,
  date: string = today(),
  batchId?: string,
): Garden {
  const selected = [...new Set(ids)];
  // A number is the amount each plant got; a map gives each plant its own share.
  const each = (id: string) => (typeof quantity === 'number' ? quantity : quantity?.[id]);
  const total = round6(selected.reduce((sum, id) => sum + (each(id) ?? 0), 0));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || date > today())
    throw Error('Choose a date that is not in the future');
  if (!['Water', 'Fertilize', 'Prune', 'Spray', 'Repot'].includes(activity))
    throw Error('Unknown care activity');
  if (!selected.length || selected.some((id) => !g.plants.some((p) => p.id === id && isAlive(p))))
    throw Error('Select valid plants');
  if (activity === 'Fertilize' && !productId) throw Error('Select a fertilizer');
  if (productId) {
    const p = g.products.find((p) => p.id === productId);
    if (!p || p.retiredOn) throw Error('That product is no longer in stock');
    if (p.expiry && p.expiry < today()) throw Error(`${p.name} has expired`);
    if (selected.some((id) => !(Number.isFinite(each(id)) && each(id)! > 0)))
      throw Error(`Invalid amount: enter how much ${p.name} you used`);
    const need = total;
    if (p.quantity < need - 1e-9)
      throw Error(
        `Not enough ${p.name}: ${+p.quantity.toFixed(3)} ${p.unit} left, ` +
          `this needs ${+need.toFixed(3)} ${p.unit}`,
      );
  }
  const product = g.products.find((p) => p.id === productId);
  return {
    ...g,
    stock: product
      ? [
          ...(g.stock || []),
          {
            id: uid(),
            productId: product.id,
            delta: -total,
            unit: product.unit,
            date,
            reason: 'Care',
            ...(batchId ? { referenceId: batchId } : {}),
          },
        ]
      : g.stock,
    products: g.products.map((p) =>
      p.id === productId ? { ...p, quantity: Math.max(0, round6(p.quantity - total)) } : p,
    ),
    care: [
      ...g.care,
      ...selected.map((plantId) => ({
        id: uid(),
        plantId,
        activity,
        date,
        notes,
        productId,
        quantity: product ? each(plantId) : undefined,
        unit: product?.unit,
        ...(batchId ? { batchId } : {}),
      })),
    ],
  };
}

/** Pot diameter assumed for a plant whose pot size was never entered (same as the layout). */
export const DEFAULT_POT_CM = 30;

/**
 * Split a total amount among plants by pot size. Shares follow the pot's top area
 * (diameter squared), the usual way top-dressing and feed doses scale between pots: an
 * 18 in pot gets about 2.25 times a 12 in pot. Plants with no pot size count as 30 cm.
 */
export function splitByPot(g: Garden, ids: string[], total: number): Record<string, number> {
  const selected = [...new Set(ids)];
  const weight = (id: string) => {
    const d = g.plants.find((p) => p.id === id)?.potDiameter;
    return (d && d > 0 ? d : DEFAULT_POT_CM) ** 2;
  };
  const sum = selected.reduce((s, id) => s + weight(id), 0);
  const exact = selected.map((id) => (sum ? (total * weight(id)) / sum : 0));
  // Round each share to 2 decimals (more only if a share would round to nothing), then hand
  // the rounding leftover out largest-remainder first, so the shares add up to the total.
  let places = 2;
  while (places < 6 && exact.some((q) => q > 0 && Math.floor(q * 10 ** places) === 0)) places++;
  const f = 10 ** places;
  const floors = exact.map((q) => Math.floor(q * f + 1e-9));
  let left = Math.round(total * f) - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((q, i) => [q * f - floors[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0 && k < order.length; k++, left--) floors[order[k][1]]++;
  return Object.fromEntries(selected.map((id, i) => [id, floors[i] / f]));
}

/** Drops floating-point dust (0.1 + 0.2) from stored amounts. */
const round6 = (q: number) => Math.round(q * 1e6) / 1e6;

/** An amount for display: at most 2 decimals (3 for tiny amounts), no trailing zeros. */
export const amount = (q: number) => String(+q.toFixed(Math.abs(q) > 0 && Math.abs(q) < 0.1 ? 3 : 2));

/** One Log care as the person entered it: the plants, each product's total and the split. */
export type CareBatch = {
  key: string;
  activity: string;
  date: string;
  notes: string;
  plantIds: string[];
  products: { productId: string; total: number; unit: string; perPlant: Record<string, number> }[];
  records: Care[];
};

/** Group care records into the logs they were entered as (a record with no batch is its own). */
export function careBatches(g: Garden, records: Care[] = g.care): CareBatch[] {
  const map = new Map<string, Care[]>();
  for (const c of records) {
    const k = c.batchId || c.id;
    map.set(k, [...(map.get(k) || []), c]);
  }
  return [...map].map(([key, list]) => {
    const products = new Map<string, CareBatch['products'][number]>();
    for (const c of list)
      if (c.productId && c.quantity != null) {
        const p = products.get(c.productId) || {
          productId: c.productId,
          total: 0,
          unit: c.unit || g.products.find((x) => x.id === c.productId)?.unit || '',
          perPlant: {},
        };
        p.total = round6(p.total + c.quantity);
        p.perPlant[c.plantId] = (p.perPlant[c.plantId] || 0) + c.quantity;
        products.set(c.productId, p);
      }
    return {
      key,
      activity: list[0].activity,
      date: list[0].date,
      notes: list[0].notes.replace(COMBINED, ''),
      plantIds: [...new Set(list.map((c) => c.plantId))],
      products: [...products.values()],
      records: list,
    };
  });
}

/** Delete one Log care (all its plants and products) and put the products back in stock. */
export function deleteCareBatch(g: Garden, key: string): Garden {
  const batch = careBatches(g).find((b) => b.key === key);
  if (!batch) throw Error('That care entry no longer exists');
  const ids = new Set(batch.records.map((c) => c.id));
  const refunds = new Map(batch.products.map((p) => [p.productId, p.total]));
  // A log made by this version wrote its stock change under the batch key: remove it. An
  // older one did not, so add a movement that puts the amount back.
  const linked = (s: StockMovement) => s.reason === 'Care' && s.referenceId === key;
  const stock = (g.stock || []).filter((s) => !linked(s));
  for (const [productId, total] of refunds)
    if (!(g.stock || []).some((s) => linked(s) && s.productId === productId)) {
      const p = g.products.find((x) => x.id === productId);
      if (p)
        stock.push({
          id: uid(),
          productId,
          delta: total,
          unit: p.unit,
          date: today(),
          reason: 'Care undone',
          referenceId: key,
        });
    }
  return {
    ...g,
    care: g.care.filter((c) => !ids.has(c.id)),
    stock,
    products: g.products.map((p) =>
      refunds.has(p.id) ? { ...p, quantity: p.quantity + refunds.get(p.id)! } : p,
    ),
  };
}

/**
 * Log one care activity for one or more plants, optionally with several products mixed (e.g.
 * two fertilizers in one feed). Each product gets a record per plant so each plant's history
 * and each product's stock are right; all records share a batch id so the journal shows the
 * whole log as one entry that can be edited or deleted together.
 */
export function recordCareMix(
  g: Garden,
  ids: string[],
  activity: string,
  notes: string,
  items: { productId: string; quantity: number | Record<string, number>; label?: string }[],
  date: string = today(),
  batchId: string = uid(),
): Garden {
  const used = items.filter((i) => i.productId);
  if (new Set(used.map((i) => i.productId)).size !== used.length)
    throw Error('Each product can be added once');
  if (used.length < 2)
    return recordCare(g, ids, activity, notes, used[0]?.productId, used[0]?.quantity, date, batchId);
  return used.reduce(
    (next, item) => recordCare(next, ids, activity, notes, item.productId, item.quantity, date, batchId),
    g,
  );
}

/** Replace one Log care with an edited version, as if the old one had never been logged. */
export function editCareBatch(
  g: Garden,
  key: string,
  ids: string[],
  activity: string,
  notes: string,
  items: { productId: string; quantity: number | Record<string, number> }[],
  date: string,
): Garden {
  return recordCareMix(deleteCareBatch(g, key), ids, activity, notes, items, date);
}

/** Human-readable message for anything thrown. */
export const errorText = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error:\s*/, '');
