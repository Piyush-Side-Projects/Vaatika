import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARCHIVED_NOTE, isAlive, markDead, recordCare, revive, today, upgradeGarden } from '../src/model.ts';
import { fromRows, toRows } from '../src/data/rows.ts';
import { sampleGarden } from './support/sample.mjs';

const G = '10000000-0000-4000-8000-0000000000aa';

test('a plant can be marked dead with a date and cause, then revived', () => {
  const g = sampleGarden();
  const id = g.plants[0].id;
  const dead = markDead(g, id, '2026-12-01', '  Root rot  ');
  assert.equal(isAlive(dead.plants[0]), false);
  assert.deepEqual([dead.plants[0].diedOn, dead.plants[0].deathNote], ['2026-12-01', 'Root rot']);
  assert.equal(dead.care.length, g.care.length, 'history is kept');
  assert.equal(dead.careRules.length, g.careRules.length, 'reminders are kept for a revival');
  const alive = revive(dead, id);
  assert.equal(isAlive(alive.plants[0]), true);
  assert.equal(alive.plants[0].deathNote, undefined);
});

test('death date cannot be in the future or before planting', () => {
  const g = sampleGarden();
  const id = g.plants[0].id;
  assert.throws(() => markDead(g, id, '2999-01-01'), /future/);
  const planted = { ...g, plants: [{ ...g.plants[0], plantedOn: '2026-11-01' }] };
  assert.throws(() => markDead(planted, id, '2026-10-01'), /before/);
  assert.doesNotThrow(() => markDead(g, id, today()));
});

test('care cannot be logged for a dead plant', () => {
  const s = sampleGarden();
  const g = markDead(s, s.plants[0].id, '2026-12-01');
  assert.throws(() => recordCare(g, [g.plants[0].id], 'Water', ''), /valid plants/);
});

test('archived plants from older versions become dead plants', () => {
  const g = sampleGarden();
  g.plants.push(
    { ...g.plants[0], id: 'a', archived: true, archivedAt: '2026-11-20T08:00:00.000Z' },
    { ...g.plants[0], id: 'b', archived: false, archivedAt: undefined },
  );
  const up = upgradeGarden(JSON.parse(JSON.stringify(g)));
  const a = up.plants.find((p) => p.id === 'a');
  assert.deepEqual([a.diedOn, a.deathNote, 'archived' in a], ['2026-11-20', ARCHIVED_NOTE, false]);
  assert.ok(isAlive(up.plants.find((p) => p.id === 'b')));
  assert.equal(upgradeGarden(up), up, 'nothing to do the second time');
});

test('dead status maps to rows and back; an old archived row reads as dead', () => {
  const s = sampleGarden();
  const g = markDead(s, s.plants[0].id, '2026-12-01', 'Frost');
  const rows = toRows(g, G);
  assert.deepEqual([rows.plants[0].died_on, rows.plants[0].death_note], ['2026-12-01', 'Frost']);
  assert.equal('archived_at' in rows.plants[0], false);
  assert.equal(fromRows(rows).plants[0].diedOn, '2026-12-01');
  rows.plants[0] = {
    ...rows.plants[0],
    died_on: null,
    death_note: null,
    archived_at: '2026-11-02T00:00:00Z',
  };
  assert.equal(fromRows(rows).plants[0].diedOn, '2026-11-02');
});
