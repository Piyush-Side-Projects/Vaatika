import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toRows, diff, isEmpty } from '../src/data/rows.ts';
import { sampleGarden } from './support/sample.mjs';

const id = () => crypto.randomUUID();

const G = '10000000-0000-4000-8000-0000000000aa';
test('diff of identical snapshots is empty', () => {
  const g = sampleGarden();
  assert.ok(isEmpty(diff(toRows(g, G), toRows(structuredClone(g), G))));
});

test('diff upserts changed rows and deletes removed ones', () => {
  const g = sampleGarden();
  const next = {
    ...g,
    products: [{ ...g.products[0], quantity: 4 }],
    zones: [...g.zones, { id: id(), name: 'Tank', width: 1, length: 1 }],
    observations: [],
  };
  const c = diff(toRows(g, G), toRows(next, G));
  assert.equal(c.upsert.inventory.length, 1);
  assert.equal(c.upsert.zones.length, 1);
  assert.deepEqual(c.delete.garden_observations, [g.observations[0].id]);
  assert.equal(c.upsert.plants, undefined);
});

test('cleared optional fields become null so the database clears them', () => {
  const g = sampleGarden();
  const next = { ...g, plants: [{ ...g.plants[0], potLitres: undefined }] };
  assert.equal(diff(toRows(g, G), toRows(next, G)).upsert.plants[0].pot_litres, null);
});
