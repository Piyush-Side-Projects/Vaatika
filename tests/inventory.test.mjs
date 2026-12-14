import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert, purchase, totals, addProduct } from '../src/inventory.ts';
import { empty, recordCare } from '../src/model.ts';
test('mass and volume conversions', () => {
  assert.equal(convert(2, 'kg', 'g'), 2000);
  assert.equal(convert(500, 'ml', 'L'), 0.5);
  assert.throws(() => convert(1, 'kg', 'L'));
});
test('purchase adds stock and one expense', () => {
  const g = addProduct(empty, { id: 'p', name: 'Compost', unit: 'g', quantity: 0 });
  const n = purchase(g, 'p', 2, 'kg', 150);
  assert.equal(n.products[0].quantity, 2000);
  assert.equal(n.expenses.length, 1);
  assert.equal(n.stock[0].delta, 2000);
});
test('care does not duplicate expense', () => {
  const g = purchase(
    { ...empty, plants: [{ id: 'a' }], products: [{ id: 'p', name: 'Compost', unit: 'g', quantity: 0 }] },
    'p',
    1,
    'kg',
    100,
  );
  const n = recordCare(g, ['a'], 'Fertilize', '', 'p', 100);
  assert.equal(n.expenses.length, 1);
  assert.equal(n.stock[1].delta, -100);
  assert.equal(n.products[0].quantity, 900);
});
test('totals use paise', () =>
  assert.equal(
    totals(
      {
        ...empty,
        expenses: [
          { category: 'Soil', amount: 0.1 },
          { category: 'Soil', amount: 0.2 },
        ],
      },
      'category',
    )[0].amount,
    0.3,
  ));

test('editing stock records a correction, not an expense', async () => {
  const { updateProduct } = await import('../src/inventory.ts');
  const g = addProduct(empty, { id: 'p', name: 'Compost', unit: 'kg', quantity: 2, lowStock: 1 });
  const n = updateProduct(g, { id: 'p', name: 'Vermicompost', unit: 'kg', quantity: 5, lowStock: 1 });
  assert.equal(n.products[0].name, 'Vermicompost');
  assert.equal(n.stock.at(-1).delta, 3);
  assert.equal(n.stock.at(-1).reason, 'Stock correction');
  assert.equal(n.expenses.length, 0);
  // Same amount in another unit of the same measure is not a correction.
  const m = updateProduct(g, { id: 'p', name: 'Compost', unit: 'g', quantity: 2000, lowStock: 0 });
  assert.equal(m.stock.length, g.stock.length);
  assert.throws(() => updateProduct(g, { id: 'p', name: 'Compost', unit: 'L', quantity: 2 }));
  assert.throws(() => updateProduct(g, { id: 'p', name: ' ', unit: 'kg', quantity: 2 }));
});

test('deleting a product removes its spending and keeps care history', async () => {
  const { deleteProduct } = await import('../src/inventory.ts');
  let g = {
    ...empty,
    plants: [{ id: 'a', name: 'Lemon' }],
    products: [{ id: 'p', name: 'Compost', unit: 'g', quantity: 0 }],
  };
  g = purchase(g, 'p', 1, 'kg', 100);
  g = recordCare(g, ['a'], 'Fertilize', 'side dress', 'p', 200);
  g = {
    ...g,
    careRules: [
      {
        id: 'r',
        plantId: 'a',
        activity: 'Fertilize',
        intervalDays: 30,
        startOn: '2026-01-01',
        productId: 'p',
      },
    ],
    careSkips: ['r:2026-01-01'],
  };
  const n = deleteProduct(g, 'p');
  assert.equal(n.products.length, 0);
  assert.equal(n.expenses.length, 0, 'its purchase no longer counts as spending');
  assert.equal(n.care.length, 1);
  assert.equal(n.care[0].productId, undefined);
  assert.match(n.care[0].notes, /Compost 200 g · side dress/);
  assert.equal(n.careRules.length, 0);
  assert.equal(n.careSkips.length, 0);
  assert.equal(n.stock.length, 0);
});
