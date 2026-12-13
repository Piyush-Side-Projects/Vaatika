import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProfile } from '../src/plant-profile.ts';
const form = () => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ name: 'Lemon 1', species: 'Lemon', zoneId: 'z', stage: 'Flowering' }))
    f.set(k, v);
  return f;
};
test('unknown pH remains unknown', () =>
  assert.equal(parseProfile(form(), [{ id: 'z' }], 'p').soilPh, undefined));
test('invalid pH rejected', () => {
  const f = form();
  f.set('soilPh', '15');
  assert.throws(() => parseProfile(f, [{ id: 'z' }], 'p'));
});
test('invalid zone rejected', () => assert.throws(() => parseProfile(form(), [], 'p')));
test('valid profile retains zone and stage', () => {
  const p = parseProfile(form(), [{ id: 'z' }], 'p');
  assert.equal(p.zoneId, 'z');
  assert.equal(p.stage, 'Flowering');
});
