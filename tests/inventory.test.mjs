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
