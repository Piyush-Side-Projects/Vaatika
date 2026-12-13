import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty } from '../src/model.ts';
import { observe, sow, germinate, dilution, potVolume, soilMix, deletePlant } from '../src/garden-tools.ts';
import { sampleGarden } from './support/sample.mjs';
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

test('deletePlant leaves other plants and unlinks purchases', () => {
  const g = sampleGarden();
  const other = { ...g.plants[0], id: 'other', name: 'Mint' };
  g.plants.push(other);
  g.care.push({ id: 'c2', plantId: 'other', activity: 'Water', date: '2026-12-02', notes: '' });
  g.expenses[0].plantId = g.plants[0].id;
  const next = deletePlant(g, g.plants[0].id);
  assert.deepEqual(
    next.plants.map((p) => p.id),
    ['other'],
  );
  assert.deepEqual(
    next.care.map((c) => c.id),
    ['c2'],
  );
  assert.equal(next.careRules.length, 0);
  assert.equal(next.careSkips.length, 0);
  assert.equal(next.observations.length, 0);
  assert.equal(next.expenses[0].plantId, undefined);
  assert.equal(next.stock.length, 1, 'inventory history is kept');
});
