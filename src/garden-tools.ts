import { uid, today, type Garden, type Observation } from './model.ts';
export function observe(g: Garden, o: Observation): Garden {
  if (
    !['Growth', 'Harvest', 'Pest', 'Diary'].includes(o.kind) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(o.date) ||
    !Number.isFinite(Date.parse(o.date)) ||
    o.date > today() ||
    (o.kind !== 'Diary' && !o.plantId) ||
    (o.plantId && !g.plants.some((p) => p.id === o.plantId))
  )
    throw Error('Invalid observation');
  for (const n of [o.height, o.canopy, o.weight, o.count])
    if (n !== undefined && (!Number.isFinite(n) || n < 0)) throw Error('Invalid measurement');
  if (o.count !== undefined && !Number.isInteger(o.count)) throw Error('Fruit count must be whole');
  if (
    (o.kind === 'Growth' && o.height == null && o.canopy == null) ||
    (o.kind === 'Harvest' && !(o.weight || o.count)) ||
    (['Pest', 'Diary'].includes(o.kind) && !o.notes.trim())
  )
    throw Error('Enter observation details');
  return { ...g, observations: [...(g.observations || []), o] };
}
export function sow(g: Garden, id: string, n: number, notes: string): Garden {
  const p = g.products.find((p) => p.id === id && p.category === 'Seeds' && p.unit === 'pieces');
  if (!p || !Number.isInteger(n) || n <= 0 || p.quantity < n || (p.expiry && p.expiry < today()))
    throw Error('Invalid seed stock or quantity');
  const ref = uid();
  return {
    ...g,
    products: g.products.map((a) => (a.id === id ? { ...a, quantity: a.quantity - n } : a)),
    sowings: [...(g.sowings || []), { id: ref, productId: id, date: today(), sown: n, germinated: 0, notes }],
    stock: [
      ...(g.stock || []),
      {
        id: uid(),
        productId: id,
        delta: -n,
        unit: 'pieces',
        date: today(),
        reason: 'Sowing',
        referenceId: ref,
      },
    ],
  };
}
export function germinate(g: Garden, id: string, n: number): Garden {
  const s = g.sowings?.find((a) => a.id === id);
  if (!s || !Number.isInteger(n) || n < 0 || n > s.sown) throw Error('Invalid germination count');
  return { ...g, sowings: g.sowings?.map((a) => (a.id === id ? { ...a, germinated: n } : a)) };
}
const positive = (...n: number[]) => {
  if (n.some((x) => !Number.isFinite(x) || x <= 0)) throw Error('Enter positive values');
};
export function dilution(rate: number, litres: number) {
  positive(rate, litres);
  return rate * litres;
}
export function potVolume(top: number, bottom: number, height: number) {
  positive(top, bottom, height);
  return (Math.PI * height * (top * top + top * bottom + bottom * bottom)) / 12000;
}
export function soilMix(litres: number, parts: number[]) {
  positive(litres);
  if (!parts.length || parts.some((p) => !Number.isFinite(p) || p < 0) || parts.every((p) => p === 0))
    throw Error('Invalid ratio');
  const sum = parts.reduce((a, b) => a + b, 0);
  return parts.map((p) => (litres * p) / sum);
}
/**
 * Remove a plant for good, with its care history, reminders, observations and photos.
 * Purchases tied to it are kept (they are money spent) but no longer point at the plant.
 */
export function deletePlant(g: Garden, id: string): Garden {
  const rules = new Set((g.careRules || []).filter((r) => r.plantId === id).map((r) => r.id));
  return {
    ...g,
    plants: g.plants.filter((p) => p.id !== id),
    care: g.care.filter((c) => c.plantId !== id),
    careRules: (g.careRules || []).filter((r) => !rules.has(r.id)),
    careSkips: (g.careSkips || []).filter((k) => !rules.has(k.slice(0, k.lastIndexOf(':')))),
    observations: (g.observations || []).filter((o) => o.plantId !== id),
    expenses: g.expenses.map((e) => (e.plantId === id ? { ...e, plantId: undefined } : e)),
  };
}
