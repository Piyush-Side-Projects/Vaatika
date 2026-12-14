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
/**
 * Change a product's details. A change in quantity is kept in the stock ledger as an
 * adjustment, so the consumption history still adds up.
 */
export function updateProduct(g: Garden, p: Product): Garden {
  const old = g.products.find((x) => x.id === p.id);
  if (!old) throw Error('Product not found');
  if (
    !p.name.trim() ||
    !units[p.unit] ||
    !Number.isFinite(p.quantity) ||
    p.quantity < 0 ||
    !Number.isFinite(p.lowStock ?? 0) ||
    (p.lowStock ?? 0) < 0
  )
    throw Error('Enter a name, a unit and stock figures of 0 or more');
  if (p.expiry && (!/^\d{4}-\d{2}-\d{2}$/.test(p.expiry) || Number.isNaN(Date.parse(p.expiry))))
    throw Error('Enter a valid expiry date');
  if (old.unit !== p.unit && units[old.unit]?.[0] !== units[p.unit][0] && old.quantity > 0)
    throw Error(`Stock is counted in ${old.unit}; ${p.unit} measures something else`);
  const next: Product = { ...old, ...p, name: p.name.trim(), expiry: p.expiry || undefined };
  // Re-express the old stock in the new unit, so a unit change alone is not an adjustment.
  const before =
    old.unit === p.unit || !old.quantity ? old.quantity : convert(old.quantity, old.unit, p.unit);
  const delta = Math.round((next.quantity - before) * 1e6) / 1e6;
  return {
    ...g,
    products: g.products.map((x) => (x.id === p.id ? next : x)),
    stock: delta
      ? [
          ...(g.stock || []),
          { id: uid(), productId: p.id, delta, unit: p.unit, date: today(), reason: 'Stock correction' },
        ]
      : g.stock,
  };
}

/** What deleting a product touches, for the confirmation message. */
export function productUsage(g: Garden, id: string) {
  return {
    purchases: g.expenses.filter((e) => e.productId === id).length,
    care: g.care.filter((c) => c.productId === id).length,
    rules: (g.careRules || []).filter((r) => r.productId === id).length,
    sowings: (g.sowings || []).filter((s) => s.productId === id).length,
  };
}

/**
 * Delete a product. Spending and care history are kept (with the product's name written
 * into them), reminders that use it are removed, and its stock ledger and sowings go with it.
 */
export function deleteProduct(g: Garden, id: string): Garden {
  const p = g.products.find((x) => x.id === id);
  if (!p) throw Error('Product not found');
  const rules = new Set((g.careRules || []).filter((r) => r.productId === id).map((r) => r.id));
  return {
    ...g,
    products: g.products.filter((x) => x.id !== id),
    expenses: g.expenses.map((e) => (e.productId === id ? { ...e, productId: undefined } : e)),
    care: g.care.map((c) =>
      c.productId === id
        ? {
            ...c,
            productId: undefined,
            quantity: undefined,
            unit: undefined,
            notes: [`${p.name}${c.quantity != null ? ` ${c.quantity} ${c.unit || p.unit}` : ''}`, c.notes]
              .filter(Boolean)
              .join(' · '),
          }
        : c,
    ),
    careRules: g.careRules?.filter((r) => !rules.has(r.id)),
    careSkips: g.careSkips?.filter((s) => !rules.has(s.slice(0, s.lastIndexOf(':')))),
    stock: g.stock?.filter((s) => s.productId !== id),
    sowings: g.sowings?.filter((s) => s.productId !== id),
  };
}
