import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tasks, validateRule, inspection } from '../src/care-engine.ts';
const rule = {
  id: 'r',
  plantId: 'p',
  activity: 'Fertilize',
  intervalDays: 14,
  startOn: '2026-12-01',
  productId: 'a',
};
const g = {
  plants: [{ id: 'p', species: 'Lemon', stage: 'Flowering' }],
  products: [{ id: 'a', quantity: 10 }],
  care: [],
  careRules: [rule],
};
test('missing history remains explicit', () => {
  const t = tasks(g, '2026-12-13')[0];
  assert.equal(t.status, 'overdue');
  assert.match(t.reason, /No recorded fertilizer history/);
});
test('matching care resets interval', () =>
  assert.equal(
    tasks(
      { ...g, care: [{ plantId: 'p', activity: 'Fertilize', productId: 'a', date: '2026-12-10' }] },
      '2026-12-13',
    )[0].due,
    '2026-12-24',
  ));
test('other fertilizer warns but does not reset product interval', () => {
  const t = tasks(
    { ...g, care: [{ plantId: 'p', activity: 'Fertilize', productId: 'b', date: '2026-12-12' }] },
    '2026-12-13',
  )[0];
  assert.equal(t.due, '2026-12-01');
  assert.match(t.reason, /2026-12-12/);
});
test('skip advances review', () =>
  assert.equal(tasks({ ...g, careSkips: ['r:2026-12-01'] }, '2026-12-13')[0].due, '2026-12-15'));
test('dead plants get no reminders', () =>
  assert.equal(tasks({ ...g, plants: [{ ...g.plants[0], diedOn: '2026-12-10' }] }, '2026-12-13').length, 0));
test('invalid interval rejected', () => assert.throws(() => validateRule(g, { ...rule, intervalDays: 0 })));
test('flowering and monsoon guidance', () =>
  assert.match(inspection(g.plants[0], '2026-08-01'), /drainage.*flowers/));
