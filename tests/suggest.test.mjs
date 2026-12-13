import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestPlants, similarInGarden, scoreName } from '../src/suggest.ts';
import { CATALOG } from '../src/data/catalog.ts';

const first = (q, g) => {
  const s = suggestPlants(q, g)[0];
  return s && (s.source === 'catalog' ? s.plant.id : s.plant.name);
};

test('matches English names by prefix', () => assert.equal(first('pome'), 'pomegranate'));
test('matches Hindi names', () => {
  assert.equal(first('bhindi'), 'okra');
  assert.equal(first('tulsi'), 'tulsi');
  assert.equal(first('anaar'), 'pomegranate');
});
test('finds apple varieties', () => {
  assert.equal(first('apple'), 'apple');
  assert.equal(first('bael'), 'wood-apple');
  assert.equal(first('jamrul'), 'water-apple');
  const ids = suggestPlants('apple').map((s) => s.plant.id);
  for (const id of ['apple', 'water-apple', 'wood-apple', 'custard-apple']) assert.ok(ids.includes(id), id);
});
test('matches scientific names', () => assert.equal(first('Punica'), 'pomegranate'));
test('tolerates typos', () => {
  assert.equal(first('pomegranite'), 'pomegranate');
  assert.equal(first('tamater'), 'tomato');
});
test('includes similar plants from the garden', () => {
  const garden = [
    {
      id: '1',
      name: 'Balcony anaar',
      species: 'Pomegranate',
      zoneId: 'z',
      stage: 'Fruiting',
      catalogId: 'pomegranate',
    },
  ];
  const results = suggestPlants('anaar', garden);
  assert.ok(results.some((r) => r.source === 'garden'));
  assert.equal(similarInGarden(garden, 'pomegranate').length, 1);
  assert.equal(similarInGarden(garden, undefined, 'pomegranate').length, 1);
});
test('ignores single letters and gibberish', () => {
  assert.equal(suggestPlants('a').length, 0);
  assert.equal(suggestPlants('zzqx').length, 0);
});
test('exact beats prefix beats substring', () => {
  assert.ok(scoreName('mint', 'Mint') > scoreName('mint', 'Minty'));
  assert.ok(scoreName('lime', 'Lime tree') > scoreName('lime', 'Sweet lime'));
});
test('catalogue entries are complete and unique', () => {
  assert.equal(new Set(CATALOG.map((c) => c.id)).size, CATALOG.length);
  for (const c of CATALOG)
    assert.ok(c.name && c.scientific && c.waterDays > 0 && c.feedDays >= 0 && c.guide, c.id);
});
