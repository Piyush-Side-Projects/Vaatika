import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, asUser } from './support/db.mjs';

const owner = '00000000-0000-4000-8000-000000000001';
const stranger = '00000000-0000-4000-8000-000000000002';
const viewer = '00000000-0000-4000-8000-000000000003';
const garden = '10000000-0000-4000-8000-000000000001';
const zone = '20000000-0000-4000-8000-000000000001';
const plant = '30000000-0000-4000-8000-000000000001';
const product = '40000000-0000-4000-8000-000000000001';
let db;

const apply = (changes) =>
  db.query('select public.apply_garden_changes($1, $2::jsonb)', [garden, JSON.stringify(changes)]);

before(async () => {
  db = await createDatabase();
  await db.query(`insert into auth.users(id) values ($1), ($2), ($3)`, [owner, stranger, viewer]);
  await asUser(db, owner, async () => {
    await db.query(`insert into public.gardens(id, name, owner_id) values ($1, 'Terrace', $2)`, [
      garden,
      owner,
    ]);
    await db.query(`insert into public.garden_members values ($1, $2, 'viewer')`, [garden, viewer]);
    await apply({
      upsert: {
        zones: [{ id: zone, garden_id: garden, name: 'East parapet', width: 3, length: 6 }],
        plants: [
          {
            id: plant,
            garden_id: garden,
            zone_id: zone,
            name: 'Anaar',
            species_name: 'Pomegranate',
            stage: 'Fruiting',
          },
        ],
        inventory: [
          {
            id: product,
            garden_id: garden,
            name: 'Neem oil',
            unit: 'ml',
            quantity: 250,
            category: 'Pesticides',
          },
        ],
      },
    });
  });
});

test('owner can sync a batch and read it back', async () => {
  await asUser(db, owner, async () => {
    await apply({
      upsert: {
        care_activities: [
          {
            id: crypto.randomUUID(),
            garden_id: garden,
            plant_id: plant,
            activity: 'Spray',
            performed_on: '2026-12-10',
            product_id: product,
            quantity: 5,
            unit: 'ml',
            notes: '',
          },
        ],
        inventory: [
          {
            id: product,
            garden_id: garden,
            name: 'Neem oil',
            unit: 'ml',
            quantity: 245,
            category: 'Pesticides',
          },
        ],
      },
    });
    const { rows } = await db.query('select quantity from public.inventory where id = $1', [product]);
    assert.equal(Number(rows[0].quantity), 245);
    assert.equal(
      (await db.query('select count(*)::int n from public.stock_movements')).rows[0].n,
      0,
      'no trigger double-counting',
    );
  });
});

test('a failing row rolls back the whole batch', async () => {
  await asUser(db, owner, async () => {
    await assert.rejects(
      apply({
        upsert: {
          zones: [{ id: crypto.randomUUID(), garden_id: garden, name: 'Water tank', width: 1, length: 1 }],
          care_activities: [
            { id: crypto.randomUUID(), garden_id: garden, plant_id: plant, activity: 'Dance', notes: '' },
          ],
        },
      }),
    );
    assert.equal((await db.query('select count(*)::int n from public.zones')).rows[0].n, 1);
  });
});

test('strangers see nothing and cannot write', async () => {
  await asUser(db, stranger, async () => {
    assert.equal((await db.query('select count(*)::int n from public.plants')).rows[0].n, 0);
    await assert.rejects(apply({ delete: { plants: [plant] } }), /Access denied/);
  });
});

test('viewers can read but not write', async () => {
  await asUser(db, viewer, async () => {
    assert.equal((await db.query('select count(*)::int n from public.plants')).rows[0].n, 1);
    await assert.rejects(apply({ upsert: { zones: [] } }), /Access denied/);
  });
});

test('rows tagged with another garden are rejected', async () => {
  await asUser(db, owner, async () => {
    await assert.rejects(
      apply({
        upsert: {
          zones: [
            { id: crypto.randomUUID(), garden_id: crypto.randomUUID(), name: 'x', width: 1, length: 1 },
          ],
        },
      }),
      /another garden/,
    );
  });
});

test('observations enforce per-kind details', async () => {
  await asUser(db, owner, async () => {
    const base = { garden_id: garden, plant_id: plant, recorded_on: '2026-12-11', notes: '' };
    await apply({
      upsert: {
        garden_observations: [{ ...base, id: crypto.randomUUID(), kind: 'Harvest', weight_kg: 1.2 }],
      },
    });
    await assert.rejects(
      apply({ upsert: { garden_observations: [{ ...base, id: crypto.randomUUID(), kind: 'Growth' }] } }),
    );
  });
});

test('deletes remove children before parents', async () => {
  await asUser(db, owner, async () => {
    const rule = crypto.randomUUID();
    await apply({
      upsert: {
        care_rules: [
          {
            id: rule,
            garden_id: garden,
            plant_id: plant,
            activity: 'Water',
            interval_days: 3,
            start_on: '2026-12-01',
          },
        ],
        care_skips: [{ garden_id: garden, rule_id: rule, due_on: '2026-12-04' }],
      },
    });
    await apply({ upsert: { care_skips: [{ garden_id: garden, rule_id: rule, due_on: '2026-12-04' }] } });
    await apply({ delete: { care_rules: [rule] } });
    assert.equal((await db.query('select count(*)::int n from public.care_skips')).rows[0].n, 0);
  });
});

test('local seed applies cleanly and loads for the demo user', async () => {
  const { seedSql } = await import('./support/db.mjs');
  const fresh = await createDatabase();
  await fresh.exec(await seedSql());
  await asUser(fresh, '00000000-0000-4000-8000-00000000d3e0', async () => {
    assert.equal((await fresh.query('select count(*)::int n from public.plants')).rows[0].n, 3);
  });
});
