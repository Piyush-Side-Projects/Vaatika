import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  shapeVolume,
  fillLitres,
  lookupPlant,
  potNeeds,
  suggestPot,
  checkPot,
  recipeFor,
  dose,
} from '../src/calculators.ts';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('volumes of each pot shape, cm in and litres out', () => {
  near(shapeVolume('cylinder', { diameter: 20, height: 20 }), 2 * Math.PI);
  near(shapeVolume('tapered', { top: 20, bottom: 20, height: 20 }), 2 * Math.PI);
  near(shapeVolume('cuboid', { length: 50, width: 20, height: 10 }), 10);
  // A tapered box with equal ends is a cuboid; with a point at the base it is a pyramid.
  near(
    shapeVolume('tapered-box', {
      topLength: 30,
      topWidth: 20,
      bottomLength: 30,
      bottomWidth: 20,
      height: 10,
    }),
    6,
  );
  near(
    shapeVolume('tapered-box', {
      topLength: 30,
      topWidth: 30,
      bottomLength: 1e-9,
      bottomWidth: 1e-9,
      height: 30,
    }),
    9,
    1e-3,
  );
  // A hemisphere bowl of 30 cm across.
  near(shapeVolume('bowl', { diameter: 30, height: 15 }), ((2 / 3) * Math.PI * 15 ** 3) / 1000);
});

test('missing or impossible sizes are rejected', () => {
  assert.throws(() => shapeVolume('cylinder', { diameter: 20 }), /depth/);
  assert.throws(() => shapeVolume('bowl', { diameter: 20, height: 15 }), /bowl/);
});

test('mix to fill leaves room at the top', () => {
  const full = shapeVolume('cylinder', { diameter: 30, height: 30 });
  const fill = fillLitres('cylinder', { diameter: 30, height: 30 });
  near(fill, full * (27.5 / 30));
  assert.ok(
    fillLitres('tapered', { top: 30, bottom: 20, height: 25 }) <
      shapeVolume('tapered', { top: 30, bottom: 20, height: 25 }),
  );
});

test('plants are found by English or Hindi name', () => {
  assert.equal(lookupPlant('aam')?.name, 'Mango');
  assert.equal(lookupPlant('Tulsi')?.kind, 'Herb');
  assert.equal(lookupPlant('not a plant'), undefined);
});

test('big plants warn in a small pot; a suitable pot passes', () => {
  const mango = potNeeds(lookupPlant('Mango'));
  assert.ok(mango.big);
  const small = checkPot(mango, 20, 25);
  assert.ok(small.some((c) => c.level === 'alert' && /Too small/.test(c.text)));
  assert.ok(small.some((c) => /Too shallow/.test(c.text)));
  const pot = suggestPot(mango);
  assert.ok(pot.litres >= mango.minLitres && pot.height >= mango.minDepth);
  const ok = checkPot(mango, pot.litres, pot.height);
  assert.ok(ok.some((c) => c.level === 'ok'));
  assert.ok(
    ok.some((c) => /big pot/.test(c.text)),
    'still reminds that it keeps growing',
  );
  assert.ok(potNeeds(lookupPlant('Coconut')).groundTree);
  assert.ok(!potNeeds(lookupPlant('Tulsi')).big);
  assert.ok(potNeeds(lookupPlant('Carrot')).minDepth >= 30, 'root crops need depth');
});

test('soil recipe follows the plant', () => {
  assert.equal(recipeFor(lookupPlant('Lemon')).id, 'citrus');
  assert.equal(recipeFor(lookupPlant('Aloe vera')).id, 'succulent');
  assert.equal(recipeFor(lookupPlant('Tomato')).id, 'vegetable');
  assert.equal(recipeFor(undefined).id, 'general');
});

test('dose scales the label rate to the water', () => {
  assert.equal(dose(5, 1, 16), 80);
  assert.equal(dose(10, 4, 2), 5);
  assert.throws(() => dose(0, 1, 1));
});
