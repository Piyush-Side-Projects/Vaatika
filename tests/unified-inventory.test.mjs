import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteExpense,
  history,
  matchItem,
  recordEntry,
  restoreItem,
  retireItem,
  spending,
  useItem,
} from '../src/inventory.ts';
import { empty, recordCareMix, today, upgradeGarden } from '../src/model.ts';

const day = '2026-12-01';
const buy = (g, extra = {}) =>
  recordEntry(g, {
    mode: 'bought',
    name: 'Vermicompost',
    category: 'Fertilizers',
    quantity: 5,
    unit: 'kg',
    amount: 250,
    date: day,
    ...extra,
  });

test('a purchase creates the item, its stock and the spending in one step', () => {
  const g = buy(empty);
  assert.equal(g.products.length, 1);
  assert.deepEqual([g.products[0].quantity, g.products[0].unit], [5, 'kg']);
  assert.deepEqual([g.expenses[0].amount, g.expenses[0].date, g.expenses[0].quantity], [250, day, 5]);
  assert.equal(g.expenses[0].productId, g.products[0].id);
  assert.deepEqual([g.stock[0].reason, g.stock[0].referenceId], ['Purchase', g.expenses[0].id]);
});

test('buying the same item again tops it up, in its own unit', () => {
  const g = buy(buy(empty), { name: ' vermicompost ', quantity: 500, unit: 'g', amount: 30 });
  assert.equal(g.products.length, 1);
  assert.equal(g.products[0].quantity, 5.5);
  assert.equal(g.expenses.length, 2);
  assert.equal(g.expenses[1].quantity, 0.5);
  assert.equal(matchItem(g, 'VERMICOMPOST').id, g.products[0].id);
  assert.equal(matchItem(g, 'Vermicompost', 'L'), undefined, 'a different measure is a different item');
});

test('stock you already had adds no spending; other spending adds no stock', () => {
  let g = recordEntry(empty, {
    mode: 'owned',
    name: 'Trowel',
    category: 'Tools',
    quantity: 2,
    unit: 'pieces',
    date: day,
  });
  assert.equal(g.expenses.length, 0);
  assert.equal(g.stock[0].reason, 'Opening balance');
  g = recordEntry(g, {
    mode: 'expense',
    name: 'Gardener visit',
    category: 'Other',
    quantity: 0,
    unit: '',
    amount: 300,
    date: day,
  });
  assert.equal(g.products.length, 1);
  assert.equal(g.expenses.at(-1).productId, undefined);
  assert.throws(
    () => recordEntry(g, { mode: 'bought', name: 'X', category: 'Soil', quantity: 1, unit: 'kg', date: day }),
    /price/,
  );
  assert.throws(() => buy(g, { date: '2999-01-01' }), /future/);
});

test('using some lowers the stock and records what for', () => {
  const g = buy(empty);
  const id = g.products[0].id;
  const n = useItem(g, id, 750, 'g', day, 'New bed');
  assert.equal(n.products[0].quantity, 4.25);
  assert.deepEqual(
    [n.stock.at(-1).reason, n.stock.at(-1).delta, n.stock.at(-1).note],
    ['Used', -0.75, 'New bed'],
  );
  assert.equal(n.expenses.length, 1, 'using is not spending');
  assert.throws(() => useItem(g, id, 6, 'kg', day), /Only 5 kg left/);
});

test('tools can be broken one at a time, or all, and restored', () => {
  let g = recordEntry(empty, {
    mode: 'bought',
    name: 'Clay pot',
    category: 'Pots',
    quantity: 3,
    unit: 'pieces',
    amount: 600,
    date: day,
  });
  const id = g.products[0].id;
  g = retireItem(g, id, 'Broken', day, 'Fell off the parapet', 1);
  assert.equal(g.products[0].quantity, 2);
  assert.equal(g.products[0].retiredOn, undefined, 'the rest stay in stock');
  g = retireItem(g, id, 'Lost', day);
  assert.deepEqual([g.products[0].quantity, g.products[0].retiredReason], [0, 'Lost']);
  assert.throws(() => useItem(g, id, 1, 'pieces', day));
  g = restoreItem(g, id);
  assert.deepEqual([g.products[0].quantity, g.products[0].retiredOn], [2, undefined]);
  assert.deepEqual(
    history(g)
      .filter((e) => e.productId === id)
      .map((e) => e.kind),
    ['restored', 'lost', 'broken', 'bought'],
  );
});

test('history is one timeline, newest first, without counting a purchase twice', () => {
  let g = buy(empty);
  g = useItem(g, g.products[0].id, 1, 'kg', '2026-12-05');
  g = recordEntry(g, {
    mode: 'expense',
    name: 'Delivery',
    category: 'Other',
    amount: 40,
    date: '2026-12-03',
  });
  assert.deepEqual(
    history(g).map((e) => e.kind),
    ['used', 'expense', 'bought'],
  );
  const s = spending(g, '2026-12');
  assert.deepEqual([s.total, s.month, s.byCategory[0].label], [290, 290, 'Fertilizers']);
});

test('deleting a purchase takes its stock back, unless it has been used', () => {
  const g = buy(empty);
  const n = deleteExpense(g, g.expenses[0].id);
  assert.deepEqual([n.expenses.length, n.products[0].quantity, n.stock.length], [0, 0, 0]);
  const used = useItem(g, g.products[0].id, 1, 'kg', day);
  assert.throws(() => deleteExpense(used, g.expenses[0].id), /used since/);
});

test('care can combine several products, each taking its own stock', () => {
  let g = {
    ...buy(empty),
    plants: [
      { id: 'a', name: 'Mango' },
      { id: 'b', name: 'Lemon' },
    ],
  };
  g = recordEntry(g, {
    mode: 'bought',
    name: 'Bone meal',
    category: 'Fertilizers',
    quantity: 1,
    unit: 'kg',
    amount: 90,
    date: day,
  });
  const [vc, bm] = g.products;
  const n = recordCareMix(
    g,
    ['a', 'b'],
    'Fertilize',
    'Mixed in water',
    [
      { productId: vc.id, quantity: 0.2, label: 'Vermicompost 200 g' },
      { productId: bm.id, quantity: 0.05, label: 'Bone meal 50 g' },
    ],
    today(),
  );
  assert.equal(n.care.length, 4);
  assert.equal(n.products[0].quantity, 4.6);
  assert.equal(n.products[1].quantity, 0.9);
  // All four records are one log: same batch, the note kept as written.
  assert.equal(new Set(n.care.map((c) => c.batchId)).size, 1);
  assert.ok(n.care.every((c) => c.notes === 'Mixed in water'));
  // One product is the same as before.
  assert.equal(
    recordCareMix(g, ['a'], 'Fertilize', '', [{ productId: vc.id, quantity: 1 }]).care[0].notes,
    '',
  );
  assert.throws(() =>
    recordCareMix(g, ['a'], 'Spray', '', [
      { productId: vc.id, quantity: 1 },
      { productId: vc.id, quantity: 1 },
    ]),
  );
});

test('deleting an item takes its purchases out of the spending totals', async () => {
  const { deleteProduct, productUsage } = await import('../src/inventory.ts');
  let g = buy(empty);
  g = recordEntry(g, { mode: 'expense', name: 'Gardener visit', category: 'Other', amount: 300, date: day });
  const id = g.products[0].id;
  assert.deepEqual(productUsage(g, id).spent, 250);
  const n = deleteProduct(g, id);
  assert.deepEqual([n.expenses.length, spending(n, '2026-12').total], [1, 300]);
  assert.equal(history(n).length, 1);
});

test('older data: purchases left behind by deleted items are dropped, other spending stays', () => {
  const g = upgradeGarden({
    ...empty,
    products: [{ id: 'p', name: 'Compost', unit: 'kg', quantity: 1 }],
    expenses: [
      {
        id: 'a',
        description: 'Compost',
        category: 'Soil',
        amount: 100,
        date: day,
        productId: 'p',
        quantity: 1,
      },
      { id: 'b', description: 'Neem oil', category: 'Pesticides', amount: 250, date: day, quantity: 100 },
      {
        id: 'c',
        description: 'Old',
        category: 'Soil',
        amount: 50,
        date: day,
        productId: 'gone',
        quantity: 2,
      },
      { id: 'd', description: 'Gardener', category: 'Other', amount: 300, date: day },
    ],
  });
  assert.deepEqual(
    g.expenses.map((e) => e.id),
    ['a', 'd'],
  );
});

test('older data: Equipment is now Tools', () => {
  const g = upgradeGarden({
    ...empty,
    products: [{ id: 't', name: 'Shears', unit: 'pieces', quantity: 1, category: 'Equipment' }],
    expenses: [{ id: 'e', description: 'Shears', category: 'Equipment', amount: 1, date: day }],
  });
  assert.equal(g.products[0].category, 'Tools');
  assert.equal(g.expenses[0].category, 'Tools');
});

test('a total amount is shared among plants by pot size', async () => {
  const { splitByPot, recordCare } = await import('../src/model.ts');
  const base = buy(empty);
  const g = {
    ...base,
    plants: [
      { id: 'big', name: 'Mango', potDiameter: 45, status: 'Healthy' },
      { id: 'small', name: 'Lemon', potDiameter: 30, status: 'Healthy' },
      { id: 'none', name: 'Tulsi', status: 'Healthy' },
    ],
  };
  const share = splitByPot(g, ['big', 'small', 'none'], 4.25);
  // 45² : 30² : 30² = 2.25 : 1 : 1
  assert.equal(+share.big.toFixed(6), 2.25);
  assert.equal(+share.small.toFixed(6), 1);
  assert.equal(+share.none.toFixed(6), 1);
  const n = recordCare(g, ['big', 'small', 'none'], 'Fertilize', '', g.products[0].id, share, today());
  assert.equal(+n.products[0].quantity.toFixed(6), 0.75);
  assert.equal(+n.stock.at(-1).delta.toFixed(6), -4.25);
  assert.equal(+n.care.find((c) => c.plantId === 'big').quantity.toFixed(6), 2.25);
  assert.throws(
    () =>
      recordCare(g, ['big', 'small'], 'Fertilize', '', g.products[0].id, splitByPot(g, ['big', 'small'], 6)),
    /Not enough/,
  );
});

test('a combined log is one journal entry that can be edited and deleted', async () => {
  const { careBatches, deleteCareBatch, editCareBatch, splitByPot, upgradeGarden } =
    await import('../src/model.ts');
  let g = buy(empty, { quantity: 30 });
  g = recordEntry(g, {
    mode: 'bought',
    name: 'Neem khali',
    category: 'Fertilizers',
    quantity: 5,
    unit: 'kg',
    amount: 90,
    date: day,
  });
  g = {
    ...g,
    plants: [
      { id: 'a', name: 'Fig', potDiameter: 60, status: 'Healthy' },
      { id: 'b', name: 'Guava', potDiameter: 30, status: 'Healthy' },
      { id: 'c', name: 'Lemon', potDiameter: 30, status: 'Healthy' },
    ],
  };
  const [vc, nk] = g.products;
  const ids = ['a', 'b', 'c'];
  // Shares are rounded to 2 decimals and still add up to the total.
  const share = splitByPot(g, ids, 2.5);
  assert.deepEqual(share, { a: 1.67, b: 0.42, c: 0.41 });
  let n = recordCareMix(g, ids, 'Fertilize', '1:10', [
    { productId: vc.id, quantity: splitByPot(g, ids, 25) },
    { productId: nk.id, quantity: share },
  ]);
  // Separately logged care for one plant stays its own entry.
  n = recordCareMix(n, ['b'], 'Water', '', []);
  const batches = careBatches(n);
  assert.equal(batches.length, 2);
  const mix = batches.find((b) => b.activity === 'Fertilize');
  assert.deepEqual(mix.plantIds, ids);
  assert.deepEqual(
    mix.products.map((p) => +p.total.toFixed(6)),
    [25, 2.5],
  );
  assert.equal(n.products[0].quantity, 5);

  // Edit: fewer plants, less compost. Stock reflects only the edited log.
  const e = editCareBatch(
    n,
    mix.key,
    ['a', 'b'],
    'Fertilize',
    'edited',
    [{ productId: vc.id, quantity: splitByPot(n, ['a', 'b'], 10) }],
    today(),
  );
  assert.equal(+e.products[0].quantity.toFixed(6), 20);
  assert.equal(+e.products[1].quantity.toFixed(6), 5);
  assert.equal(careBatches(e).length, 2);
  assert.equal(e.care.filter((c) => c.activity === 'Fertilize').length, 2);

  // Delete puts stock back and removes the stock movements.
  const d = deleteCareBatch(n, mix.key);
  assert.deepEqual([+d.products[0].quantity.toFixed(6), +d.products[1].quantity.toFixed(6)], [30, 5]);
  assert.equal(d.care.length, 1);
  assert.ok(!(d.stock || []).some((s) => s.reason === 'Care'));

  // Logs saved before grouping (a "Combined with" note per product) are grouped on load, and
  // deleting one refunds stock with a new movement.
  const old = {
    ...g,
    care: [
      {
        id: '1',
        plantId: 'a',
        activity: 'Fertilize',
        date: day,
        notes: '1:10 · Combined with Neem khali 2 kg total',
        productId: vc.id,
        quantity: 1.5,
        unit: 'kg',
      },
      {
        id: '2',
        plantId: 'b',
        activity: 'Fertilize',
        date: day,
        notes: '1:10 · Combined with Neem khali 2 kg total',
        productId: vc.id,
        quantity: 0.5,
        unit: 'kg',
      },
      {
        id: '3',
        plantId: 'a',
        activity: 'Fertilize',
        date: day,
        notes: '1:10 · Combined with Vermicompost 2 kg total',
        productId: nk.id,
        quantity: 1.5,
        unit: 'kg',
      },
      {
        id: '4',
        plantId: 'b',
        activity: 'Fertilize',
        date: day,
        notes: '1:10 · Combined with Vermicompost 2 kg total',
        productId: nk.id,
        quantity: 0.5,
        unit: 'kg',
      },
    ],
  };
  const up = upgradeGarden(old);
  const [legacy] = careBatches(up);
  assert.equal(careBatches(up).length, 1);
  assert.equal(legacy.notes, '1:10');
  const r = deleteCareBatch(up, legacy.key);
  assert.equal(r.products[0].quantity, 32);
  assert.equal(r.stock.at(-1).reason, 'Care undone');
});
