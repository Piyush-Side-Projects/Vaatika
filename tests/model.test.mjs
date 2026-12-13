import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordCare, empty } from '../src/model.ts';
const fixture = () => ({
  ...empty,
  plants: [{ id: 'a' }, { id: 'b' }],
  products: [{ id: 'p', quantity: 10, unit: 'g' }],
});
test('bulk care creates one record per distinct plant and deducts stock', () => {
  const g = fixture();
  const next = recordCare(g, ['a', 'b', 'a'], 'Fertilize', '', 'p', 2);
  assert.equal(next.care.length, 2);
  assert.equal(next.products[0].quantity, 6);
  assert.equal(g.products[0].quantity, 10);
  assert.equal(next.expenses.length, 0);
});
test('rejects insufficient inventory', () =>
  assert.throws(() => recordCare(fixture(), ['a', 'b'], 'Fertilize', '', 'p', 6)));
test('rejects unknown plant', () => assert.throws(() => recordCare(fixture(), ['unknown'], 'Water', '')));
test('rejects missing fertilizer', () => assert.throws(() => recordCare(fixture(), ['a'], 'Fertilize', '')));
test('rejects invalid dose', () =>
  assert.throws(() => recordCare(fixture(), ['a'], 'Fertilize', '', 'p', NaN)));
