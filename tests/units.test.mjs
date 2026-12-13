import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatLength, fromFeetInches, lengthInputs, parseLength, toFeetInches } from '../src/units.ts';

test('feet and inches convert both ways', () => {
  assert.deepEqual(toFeetInches(160.02), { ft: 5, inches: 3 });
  assert.deepEqual(toFeetInches(30.48), { ft: 1, inches: 0 });
  assert.deepEqual(toFeetInches(30.4), { ft: 1, inches: 0 }, '11.97 in rounds up to a whole foot');
  assert.ok(Math.abs(fromFeetInches(5, 3) - 160.02) < 1e-9);
});

test('lengths are shown in the chosen units', () => {
  assert.equal(formatLength(45, 'cm'), '45 cm');
  assert.equal(formatLength(2.5, 'm'), '2.5 m');
  assert.equal(formatLength(160.02, 'cm', 'imperial'), '5 ft 3 in');
  assert.equal(formatLength(20, 'cm', 'imperial'), '7.9 in');
  assert.equal(formatLength(3.048, 'm', 'imperial'), '10 ft');
});

test('feet and inches typed in are stored in the base unit', () => {
  assert.ok(Math.abs(parseLength({ ft: '5', inches: '3' }, 'cm', 'imperial') - 160.02) < 1e-9);
  assert.ok(Math.abs(parseLength({ ft: '10', inches: '' }, 'm', 'imperial') - 3.048) < 1e-9);
  assert.ok(Math.abs(parseLength({ ft: '', inches: '8' }, 'cm', 'imperial') - 20.32) < 1e-9);
  assert.equal(parseLength({ main: '45' }, 'cm', 'metric'), 45);
  assert.equal(parseLength({ ft: '', inches: ' ' }, 'cm', 'imperial'), undefined);
  assert.throws(() => parseLength({ ft: '-1' }, 'cm', 'imperial'));
});

test('a stored value fills the inputs it came from', () => {
  assert.deepEqual(lengthInputs(160.02, 'cm', 'imperial'), { main: '', ft: '5', inches: '3' });
  assert.deepEqual(lengthInputs(3.048, 'm', 'imperial'), { main: '', ft: '10', inches: '0' });
  assert.deepEqual(lengthInputs(45, 'cm', 'metric'), { main: '45', ft: '', inches: '' });
  assert.deepEqual(lengthInputs(undefined, 'cm', 'imperial'), { main: '', ft: '', inches: '' });
});
