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
  archived?: boolean;
  archivedAt?: string;
  catalogId?: string;
  x?: number;
  y?: number;
};
/** A plant photo. `path` is set once the image is stored in cloud storage; `url` is what the browser displays. */
export type Photo = { id?: string; date: string; url: string; path?: string };
export type GardenSettings = { name: string; placeName?: string; latitude?: number; longitude?: number };
export type Product = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category?: string;
  expiry?: string;
  lowStock?: number;
};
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
};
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
  quantity?: number,
  date: string = today(),
): Garden {
  const selected = [...new Set(ids)];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || date > today())
    throw Error('Choose a date that is not in the future');
  if (!['Water', 'Fertilize', 'Prune', 'Spray', 'Repot'].includes(activity))
    throw Error('Unknown care activity');
  if (!selected.length || selected.some((id) => !g.plants.some((p) => p.id === id && !p.archived)))
    throw Error('Select valid plants');
  if (activity === 'Fertilize' && !productId) throw Error('Select a fertilizer');
  if (productId) {
    const p = g.products.find((p) => p.id === productId);
    if (
      !p ||
      (p.expiry && p.expiry < today()) ||
      quantity === undefined ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      p.quantity < quantity * selected.length
    )
      throw Error('Invalid dose or insufficient stock');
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
            delta: -quantity! * selected.length,
            unit: product.unit,
            date,
            reason: 'Care',
          },
        ]
      : g.stock,
    products: g.products.map((p) =>
      p.id === productId ? { ...p, quantity: p.quantity - quantity! * selected.length } : p,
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
        quantity,
        unit: product?.unit,
      })),
    ],
  };
}

/** Human-readable message for anything thrown. */
export const errorText = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error:\s*/, '');
