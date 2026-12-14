import { uid, today, type Garden, type Product, type RetireReason } from './model.ts';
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
    spent:
      g.expenses.filter((e) => e.productId === id).reduce((t, e) => t + Math.round(e.amount * 100), 0) / 100,
    care: g.care.filter((c) => c.productId === id).length,
    rules: (g.careRules || []).filter((r) => r.productId === id).length,
    sowings: (g.sowings || []).filter((s) => s.productId === id).length,
  };
}

/**
 * Delete a product, as if it had never been entered: its purchases leave the spending
 * totals, and its stock ledger, sowings and reminders go with it. Care history is kept,
 * with the product's name written into the note. (To keep the money spent on something
 * that broke or was lost, mark it broken instead.)
 */
export function deleteProduct(g: Garden, id: string): Garden {
  const p = g.products.find((x) => x.id === id);
  if (!p) throw Error('Product not found');
  const rules = new Set((g.careRules || []).filter((r) => r.productId === id).map((r) => r.id));
  return {
    ...g,
    products: g.products.filter((x) => x.id !== id),
    expenses: g.expenses.filter((e) => e.productId !== id),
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

/** Categories offered when adding an item. Tools and pots last; they are not used up. */
export const CATEGORIES = ['Fertilizers', 'Pesticides', 'Seeds', 'Soil', 'Plants', 'Pots', 'Tools', 'Other'];
export const UNITS = Object.keys(units);
/** Categories of things that are not used up, only broken, lost or thrown away. */
const DURABLE = new Set(['Tools', 'Pots']);
export const isDurable = (p: Pick<Product, 'category'>) => DURABLE.has(p.category || '');
export const isActive = (p: Product) => !p.retiredOn;
/** Units that measure the same thing as `unit` (g and kg, ml and L, pieces). */
export const compatibleUnits = (unit: string) => UNITS.filter((u) => units[u][0] === units[unit]?.[0]);

const validDate = (d: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)) || d > today())
    throw Error('Choose a date that is not in the future');
};
const round = (n: number) => Math.round(n * 1e6) / 1e6;
const paise = (n: number) => Math.round(n * 100) / 100;

/**
 * How an item came in: bought (adds stock and records the spend), already owned (adds
 * stock, no spend) or spending only (labour, delivery and the like: no stock).
 */
export type EntryMode = 'bought' | 'owned' | 'expense';
export type Entry = {
  mode: EntryMode;
  /** Top up this item. Without it, an active item with the same name is topped up, or a new one made. */
  productId?: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  amount?: number;
  date: string;
  plantId?: string;
  lowStock?: number;
  expiry?: string;
};

/** The active item an entry would top up, if any. */
export function matchItem(g: Garden, name: string, unit?: string) {
  const key = name.trim().toLowerCase();
  if (!key) return undefined;
  return g.products.find(
    (p) =>
      isActive(p) &&
      p.name.trim().toLowerCase() === key &&
      (!unit || units[p.unit]?.[0] === units[unit]?.[0]),
  );
}

/** Record a purchase, existing stock or a one-off spend, in one step. */
export function recordEntry(g: Garden, e: Entry): Garden {
  validDate(e.date);
  const name = e.name.trim();
  if (!name) throw Error('Enter what you bought');
  if (e.plantId && !g.plants.some((p) => p.id === e.plantId)) throw Error('Choose a plant from the list');
  const needsAmount = e.mode !== 'owned';
  if (needsAmount && (e.amount === undefined || !Number.isFinite(e.amount) || e.amount < 0))
    throw Error('Enter the price paid (0 if it was free)');
  const category = e.category || 'Other';
  if (e.mode === 'expense')
    return {
      ...g,
      expenses: [
        ...g.expenses,
        {
          id: uid(),
          description: name,
          category,
          amount: paise(e.amount!),
          date: e.date,
          plantId: e.plantId,
        },
      ],
    };
  if (!units[e.unit]) throw Error('Choose a unit');
  if (!Number.isFinite(e.quantity) || e.quantity <= 0) throw Error('Enter how much you got');
  if (e.lowStock !== undefined && (!Number.isFinite(e.lowStock) || e.lowStock < 0))
    throw Error('Low stock alert must be 0 or more');
  if (e.expiry && (!/^\d{4}-\d{2}-\d{2}$/.test(e.expiry) || Number.isNaN(Date.parse(e.expiry))))
    throw Error('Enter a valid expiry date');
  const existing = e.productId
    ? g.products.find((p) => p.id === e.productId && isActive(p))
    : matchItem(g, name, e.unit);
  if (e.productId && !existing) throw Error('That item is no longer in stock');
  const item: Product = existing
    ? {
        ...existing,
        quantity: round(existing.quantity + convert(e.quantity, e.unit, existing.unit)),
        expiry: e.expiry || existing.expiry,
        lowStock: e.lowStock ?? existing.lowStock,
      }
    : {
        id: uid(),
        name,
        category,
        unit: e.unit,
        quantity: round(e.quantity),
        lowStock: e.lowStock ?? 0,
        expiry: e.expiry || undefined,
      };
  const qty = round(convert(e.quantity, e.unit, item.unit));
  const ref = uid();
  return {
    ...g,
    products: existing ? g.products.map((p) => (p.id === item.id ? item : p)) : [...g.products, item],
    expenses:
      e.mode === 'bought'
        ? [
            ...g.expenses,
            {
              id: ref,
              description: item.name,
              category: item.category || category,
              amount: paise(e.amount!),
              date: e.date,
              productId: item.id,
              plantId: e.plantId,
              quantity: qty,
            },
          ]
        : g.expenses,
    stock: [
      ...(g.stock || []),
      {
        id: uid(),
        productId: item.id,
        delta: qty,
        unit: item.unit,
        date: e.date,
        reason: e.mode === 'bought' ? 'Purchase' : 'Opening balance',
        ...(e.mode === 'bought' ? { referenceId: ref } : {}),
      },
    ],
  };
}

/** Mark some of a consumable as used up: lowers its stock and keeps a note of what for. */
export function useItem(g: Garden, id: string, quantity: number, unit: string, date: string, note = '') {
  validDate(date);
  const p = g.products.find((x) => x.id === id);
  if (!p || !isActive(p)) throw Error('Item not found');
  if (!Number.isFinite(quantity) || quantity <= 0) throw Error('Enter how much you used');
  const qty = round(convert(quantity, unit, p.unit));
  if (qty > p.quantity + 1e-9)
    throw Error(`Only ${+p.quantity.toFixed(4)} ${p.unit} left. Edit the item if the stock figure is wrong.`);
  return {
    ...g,
    products: g.products.map((x) =>
      x.id === id ? { ...x, quantity: round(Math.max(0, x.quantity - qty)) } : x,
    ),
    stock: [
      ...(g.stock || []),
      {
        id: uid(),
        productId: id,
        delta: -qty,
        unit: p.unit,
        date,
        reason: 'Used',
        note: note.trim().slice(0, 300) || undefined,
      },
    ],
  };
}

export const RETIRE_REASONS: RetireReason[] = ['Broken', 'Lost', 'Discarded'];

/**
 * Mark a tool or pot broken, lost or thrown away. With `count` less than the stock, only
 * that many go (2 of 3 pots are left); otherwise the item leaves the active list, with its
 * history kept, and can be restored.
 */
export function retireItem(
  g: Garden,
  id: string,
  reason: RetireReason,
  date: string,
  note = '',
  count?: number,
): Garden {
  validDate(date);
  const p = g.products.find((x) => x.id === id);
  if (!p || !isActive(p)) throw Error('Item not found');
  if (!RETIRE_REASONS.includes(reason)) throw Error('Choose broken, lost or thrown away');
  const n = count === undefined ? p.quantity : count;
  if (!Number.isFinite(n) || n < 0 || n > p.quantity + 1e-9 || (count !== undefined && n <= 0))
    throw Error(`Choose between 1 and ${+p.quantity.toFixed(4)}`);
  const all = n >= p.quantity - 1e-9;
  const text = note.trim().slice(0, 300) || undefined;
  return {
    ...g,
    products: g.products.map((x) =>
      x.id !== id
        ? x
        : all
          ? { ...x, quantity: 0, retiredOn: date, retiredReason: reason, retiredNote: text }
          : { ...x, quantity: round(x.quantity - n) },
    ),
    stock: n
      ? [
          ...(g.stock || []),
          { id: uid(), productId: id, delta: -round(n), unit: p.unit, date, reason, note: text },
        ]
      : g.stock,
  };
}

/** Put a broken, lost or thrown-away item back in the active list, with the stock it had. */
export function restoreItem(g: Garden, id: string): Garden {
  const p = g.products.find((x) => x.id === id);
  if (!p || isActive(p)) throw Error('Item not found');
  const last = [...(g.stock || [])]
    .reverse()
    .find((s) => s.productId === id && (RETIRE_REASONS as string[]).includes(s.reason));
  const back = last ? -last.delta : 0;
  return {
    ...g,
    products: g.products.map((x) =>
      x.id === id
        ? {
            ...x,
            quantity: round(x.quantity + back),
            retiredOn: undefined,
            retiredReason: undefined,
            retiredNote: undefined,
          }
        : x,
    ),
    stock: back
      ? [
          ...(g.stock || []),
          { id: uid(), productId: id, delta: back, unit: p.unit, date: today(), reason: 'Restored' },
        ]
      : g.stock,
  };
}

/**
 * Remove a spending record entered by mistake. A purchase also takes back the stock it
 * added, unless some of it has been used since.
 */
export function deleteExpense(g: Garden, id: string): Garden {
  const e = g.expenses.find((x) => x.id === id);
  if (!e) throw Error('Record not found');
  const move = (g.stock || []).find((s) => s.referenceId === id && s.reason === 'Purchase');
  const p = move && g.products.find((x) => x.id === move.productId);
  if (move && p && p.quantity < move.delta - 1e-9)
    throw Error(
      `Some of this ${p.name} has been used since, so its stock can't be taken back. Edit the item's stock instead.`,
    );
  return {
    ...g,
    expenses: g.expenses.filter((x) => x.id !== id),
    products:
      move && p
        ? g.products.map((x) =>
            x.id === p.id ? { ...x, quantity: round(Math.max(0, x.quantity - move.delta)) } : x,
          )
        : g.products,
    stock: move ? (g.stock || []).filter((s) => s.id !== move.id) : g.stock,
  };
}

export type HistoryKind =
  | 'bought'
  | 'owned'
  | 'expense'
  | 'used'
  | 'care'
  | 'sowing'
  | 'correction'
  | 'broken'
  | 'lost'
  | 'discarded'
  | 'restored';
export type HistoryEntry = {
  id: string;
  date: string;
  kind: HistoryKind;
  name: string;
  productId?: string;
  quantity?: number;
  unit?: string;
  amount?: number;
  category?: string;
  plantId?: string;
  note?: string;
  /** The spending record behind this entry, for deleting a mistake. */
  expenseId?: string;
};

const KIND: Record<string, HistoryKind> = {
  'Opening balance': 'owned',
  Used: 'used',
  Care: 'care',
  Sowing: 'sowing',
  'Stock correction': 'correction',
  Broken: 'broken',
  Lost: 'lost',
  Discarded: 'discarded',
  Restored: 'restored',
};

/** Purchases, spending and every change in stock, newest first, as one timeline. */
export function history(g: Garden): HistoryEntry[] {
  const product = new Map(g.products.map((p) => [p.id, p]));
  const entries: HistoryEntry[] = [];
  g.expenses.forEach((e) => {
    const p = e.productId ? product.get(e.productId) : undefined;
    entries.push({
      id: e.id,
      date: e.date,
      kind: e.productId ? 'bought' : 'expense',
      name: p?.name || e.description,
      productId: e.productId,
      quantity: e.quantity,
      unit: p?.unit,
      amount: e.amount,
      category: e.category,
      plantId: e.plantId,
      expenseId: e.id,
    });
  });
  (g.stock || []).forEach((s) => {
    // A purchase's stock comes in with its spending record above.
    if (s.reason === 'Purchase') return;
    const p = product.get(s.productId);
    entries.push({
      id: s.id,
      date: s.date,
      kind: KIND[s.reason] || 'correction',
      name: p?.name || 'Deleted item',
      productId: s.productId,
      quantity: Math.abs(s.delta),
      unit: s.unit,
      category: p?.category,
      note:
        s.note ||
        (s.reason === 'Care'
          ? 'Logged as care'
          : s.reason === 'Sowing'
            ? 'Sowing journal'
            : s.reason === 'Stock correction'
              ? s.delta > 0
                ? 'Added'
                : 'Removed'
              : undefined),
    });
  });
  // Newest day first; within a day, the later record first.
  return entries
    .map((e, i) => [e, i] as const)
    .sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1])
    .map(([e]) => e);
}

/** Money spent: in all, this month, and by category (largest first). */
export function spending(g: Garden, month = today().slice(0, 7)) {
  const cents = (list: { amount: number }[]) =>
    list.reduce((s, e) => s + Math.round(e.amount * 100), 0) / 100;
  return {
    total: cents(g.expenses),
    month: cents(g.expenses.filter((e) => e.date.startsWith(month))),
    byCategory: totals(g, 'category').sort((a, b) => b.amount - a.amount),
  };
}
