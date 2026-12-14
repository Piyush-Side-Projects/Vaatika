import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plantGuidance, seasonOf, groupOf } from '../src/guidance.ts';

const plant = (o = {}) => ({
  id: 'p',
  name: 'Mango',
  species: 'Mango',
  zoneId: 'z',
  stage: 'Vegetative',
  ...o,
});
const garden = (o = {}) => ({ zones: [], plants: [], products: [], expenses: [], care: [], ...o });
const text = (g) => g.tips.map((t) => t.text).join(' | ');

test('seasons follow the Indian calendar', () => {
  assert.equal(seasonOf('2026-12-14'), 'winter');
  assert.equal(seasonOf('2026-05-01'), 'summer');
  assert.equal(seasonOf('2026-08-01'), 'monsoon');
});

test('species decide the seasonal advice', () => {
  const mango = plantGuidance(garden(), plant(), '2026-12-14');
  const lemon = plantGuidance(garden(), plant({ name: 'Lemon', species: 'Lemon' }), '2026-12-14');
  assert.match(text(mango), /flower buds/);
  assert.match(text(lemon), /Citrus slows down/);
  assert.notEqual(text(mango), text(lemon));
  assert.equal(groupOf(plant({ species: 'Chikoo' })), 'sapodilla');
});

test('two plants of one kind differ by their own care log', () => {
  const g = garden({
    care: [
      { id: 'c1', plantId: 'a', activity: 'Water', date: '2026-12-13', notes: '' },
      { id: 'c2', plantId: 'b', activity: 'Water', date: '2026-11-20', notes: '' },
      { id: 'c3', plantId: 'b', activity: 'Fertilize', date: '2026-12-10', notes: '' },
    ],
  });
  const a = plantGuidance(g, plant({ id: 'a' }), '2026-12-14');
  const b = plantGuidance(g, plant({ id: 'b' }), '2026-12-14');
  assert.match(text(a), /Watered yesterday/);
  assert.match(text(b), /Last watered 24 days ago/);
  assert.match(text(b), /Fed 4 days ago: do not add more fertilizer/);
});

test('recent pest notes come first', () => {
  const g = garden({
    observations: [{ id: 'o', plantId: 'p', date: '2026-12-10', kind: 'Pest', notes: 'Leaf miner trails' }],
  });
  const r = plantGuidance(g, plant(), '2026-12-14');
  assert.equal(r.tips[0].topic, 'pest');
  assert.match(r.tips[0].text, /Leaf miner trails/);
});

test('young fruit trees in flower are told to drop flowers; flowering plants are not told to prune', () => {
  const r = plantGuidance(
    garden(),
    plant({ name: 'Pomegranate', species: 'Pomegranate', stage: 'Flowering', plantedOn: '2026-03-01' }),
    '2026-12-14',
  );
  assert.match(text(r), /pinch off most flowers/);
  assert.doesNotMatch(text(r), /suckers|good month to prune/);
});

test('dead plants get no guidance', () =>
  assert.equal(plantGuidance(garden(), plant({ diedOn: '2026-12-01' }), '2026-12-14').tips.length, 0));
