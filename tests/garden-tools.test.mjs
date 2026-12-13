import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty } from '../src/model.ts';
import { observe, sow, germinate, dilution, potVolume, soilMix } from '../src/garden-tools.ts';
test('dilution uses supplied rate', () => assert.equal(dilution(2, 5), 10));
test('pot volume cylinder', () => assert.ok(Math.abs(potVolume(20, 20, 20) - 2 * Math.PI) < 1e-9));
test('soil ratios sum to volume', () => assert.deepEqual(soilMix(50, [2, 2, 1]), [20, 20, 10]));
test('invalid ratio rejected', () => assert.throws(() => soilMix(50, [0, 0])));
test('seed sowing deducts stock without expense', () => {
  const g = sow(
    { ...empty, products: [{ id: 's', category: 'Seeds', unit: 'pieces', quantity: 20 }] },
    's',
    5,
    '',
  );
  assert.equal(g.products[0].quantity, 15);
  assert.equal(g.expenses.length, 0);
  assert.equal(germinate(g, g.sowings[0].id, 4).sowings[0].germinated, 4);
  assert.throws(() => germinate(g, g.sowings[0].id, 6));
});
test('rejects negative growth', () =>
  assert.throws(() =>
    observe(
      { ...empty, plants: [{ id: 'p' }] },
      { id: 'o', plantId: 'p', kind: 'Growth', date: '2020-01-01', height: -1, notes: '' },
    ),
  ));
test('harvest preserves count', () =>
  assert.equal(
    observe(
      { ...empty, plants: [{ id: 'p' }] },
      { id: 'o', plantId: 'p', kind: 'Harvest', date: '2020-01-01', count: 5, notes: '' },
    ).observations[0].count,
    5,
  ));
