import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toRows, fromRows, diff, isEmpty, TABLES } from '../src/data/rows.ts';
import { createDatabase, asUser } from './support/db.mjs';

const G = '10000000-0000-4000-8000-0000000000aa';
const id = () => crypto.randomUUID();
export function sampleGarden() {
  const zone = id(),
    plant = id(),
    product = id(),
    rule = id(),
    care = id();
  return {
    zones: [{ id: zone, name: 'Terrace', width: 4, length: 8 }],
    plants: [
      {
        id: plant,
        name: 'Tulsi',
        species: 'Holy basil',
        zoneId: zone,
        stage: 'Vegetative',
        catalogId: 'tulsi',
        potLitres: 6,
        x: 1,
        y: 2,
        photos: [],
      },
    ],
    products: [
      { id: product, name: 'Vermicompost', unit: 'kg', quantity: 4.5, category: 'Fertilizers', lowStock: 1 },
    ],
    expenses: [
      {
        id: id(),
        description: 'Vermicompost',
        category: 'Fertilizers',
        amount: 250,
        date: '2026-12-01',
        productId: product,
        quantity: 5,
      },
    ],
    care: [
      {
        id: care,
        plantId: plant,
        activity: 'Fertilize',
        date: '2026-12-02',
        notes: 'Top dressed',
        productId: product,
        quantity: 0.5,
        unit: 'kg',
      },
    ],
    careRules: [{ id: rule, plantId: plant, activity: 'Water', intervalDays: 2, startOn: '2026-12-01' }],
    careSkips: [`${rule}:2026-12-03`],
    observations: [{ id: id(), plantId: plant, date: '2026-12-05', kind: 'Growth', height: 30, notes: '' }],
    sowings: [],
    stock: [
      {
        id: id(),
        productId: product,
        delta: -0.5,
        unit: 'kg',
        date: '2026-12-02',
        reason: 'Care',
        referenceId: care,
      },
    ],
  };
}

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

test('garden survives a round trip through Postgres', async () => {
  const db = await createDatabase();
  const user = id();
  await db.query('insert into auth.users(id) values ($1)', [user]);
  const g = sampleGarden();
  await asUser(db, user, async () => {
    await db.query(`insert into public.gardens(id, name, owner_id) values ($1, 'Mine', $2)`, [G, user]);
    const changes = diff(Object.fromEntries(TABLES.map((t) => [t, []])), toRows(g, G));
    await db.query('select public.apply_garden_changes($1, $2::jsonb)', [G, JSON.stringify(changes)]);
    const rows = {};
    for (const t of TABLES) {
      const res = await db.query(`select * from public.${t} where garden_id = $1`, [G]);
      // PGlite returns dates as Date objects; PostgREST returns ISO strings.
      rows[t] = res.rows.map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => [k, v instanceof Date ? v.toISOString().slice(0, 10) : v]),
        ),
      );
    }
    const back = fromRows(rows);
    assert.ok(
      isEmpty(diff(toRows(g, G), toRows(back, G))),
      JSON.stringify(diff(toRows(g, G), toRows(back, G))),
    );
  });
});
