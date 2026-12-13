import { uid, today, type Garden, type Product } from './model.ts';
const units: Record<string, [string, number]> = {
  g: ['mass', 1],
  kg: ['mass', 1000],
  ml: ['volume', 1],
  L: ['volume', 1000],
  pieces: ['count', 1],
};
export function convert(q: number, from: string, to: string) {
  if (!Number.isFinite(q) || q <= 0 || !units[from] || !units[to] || units[from][0] !== units[to][0])
    throw Error('Invalid quantity or incompatible units');
  return (q * units[from][1]) / units[to][1];
}
export function purchase(
  g: Garden,
  id: string,
  q: number,
  unit: string,
  amount: number,
  plantId?: string,
): Garden {
  const p = g.products.find((p) => p.id === id);
  if (!p || !Number.isFinite(amount) || amount < 0 || (plantId && !g.plants.some((p) => p.id === plantId)))
    throw Error('Invalid purchase');
  const qty = convert(q, unit, p.unit),
    ref = uid(),
    date = today();
  return {
    ...g,
    products: g.products.map((a) => (a.id === id ? { ...a, quantity: a.quantity + qty } : a)),
    expenses: [
      ...g.expenses,
      {
        id: ref,
        description: p.name,
        category: p.category || 'Other',
        amount: Math.round(amount * 100) / 100,
        date,
        productId: id,
        plantId,
        quantity: qty,
      },
    ],
    stock: [
      ...(g.stock || []),
      { id: uid(), productId: id, delta: qty, unit: p.unit, date, reason: 'Purchase', referenceId: ref },
    ],
  };
}
export function addProduct(g: Garden, p: Product): Garden {
  if (
    !p.name.trim() ||
    !units[p.unit] ||
    !Number.isFinite(p.quantity) ||
    p.quantity < 0 ||
    !Number.isFinite(p.lowStock ?? 0) ||
    (p.lowStock ?? 0) < 0
  )
    throw Error('Invalid product');
  return {
    ...g,
    products: [...g.products, p],
    stock: [
      ...(g.stock || []),
      ...(p.quantity
        ? [
            {
              id: uid(),
              productId: p.id,
              delta: p.quantity,
              unit: p.unit,
              date: today(),
              reason: 'Opening balance',
            },
          ]
        : []),
    ],
  };
}
export function totals(g: Garden, key: 'category' | 'month' | 'plant') {
  const out: Record<string, number> = Object.create(null);
  for (const e of g.expenses) {
    const k =
      key === 'category' ? e.category : key === 'month' ? e.date.slice(0, 7) : e.plantId || 'Unallocated';
    out[k] = (out[k] || 0) + Math.round(e.amount * 100);
  }
  return Object.entries(out).map(([label, paise]) => ({ label, amount: paise / 100 }));
}
