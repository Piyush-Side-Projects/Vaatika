import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../src/data/catalog.ts';
import { artFor, artTone, ART_KEYS } from '../src/plant-art-match.ts';

// 'flower' is a five-petal bloom used on purpose for periwinkle, portulaca and adenium.
const fallbacks = new Set(['fruit', 'veg', 'herb', 'pot', 'vine']);

test('every plant with a growing guide has its own illustration', () => {
  for (const c of CATALOG) {
    const key = artFor({ catalogId: c.id, name: c.name, kind: c.kind });
    assert.ok(ART_KEYS.includes(key), c.id);
    assert.ok(!fallbacks.has(key), `${c.id} fell back to ${key}`);
  }
});

test('names in English or Hindi find an illustration', () => {
  assert.equal(artFor({ name: 'Anaar' }), 'pomegranate');
  assert.equal(artFor({ name: 'Bhindi' }), 'okra');
  assert.equal(artFor({ name: 'Cherry tomato' }), 'tomato');
  assert.equal(artFor({ name: 'Kagzi nimbu' }), 'lemon');
  assert.equal(artFor({ name: 'Desi gulab' }), 'rose');
  assert.equal(artFor({ name: 'My plant', species: 'Mango' }), 'mango');
});

test('unknown plants fall back by kind, then to a potted plant', () => {
  assert.equal(artFor({ name: 'Xyz', kind: 'Fruit' }), 'fruit');
  assert.equal(artFor({ name: 'Xyz', kind: 'Flower' }), 'flower');
  assert.equal(artFor({ name: 'Xyz' }), 'pot');
});

test('tones group the art by family', () => {
  assert.equal(artTone('mango'), 'fruit');
  assert.equal(artTone('okra'), 'veg');
  assert.equal(artTone('mint'), 'herb');
  assert.equal(artTone('rose'), 'flower');
  assert.equal(artTone('palm'), 'leaf');
});
