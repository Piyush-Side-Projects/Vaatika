import { test } from 'node:test';
import assert from 'node:assert/strict';
import { position, overlaps } from '../src/layout.ts';
const p = { id: 'a', zoneId: 'z', potDiameter: 40 },
  z = { width: 2, length: 3 };
test('clamps pot within zone', () => assert.deepEqual(position(p, z, -1, 10), { x: 0.2, y: 2.8 }));
test('snaps to grid', () => assert.deepEqual(position(p, z, 0.74, 1.12, 0.25), { x: 0.75, y: 1 }));
test('rejects oversized pot', () => assert.throws(() => position({ ...p, potDiameter: 300 }, z, 1, 1)));
test('detects overlapping pots in same zone', () =>
  assert.equal(overlaps({ ...p, x: 1, y: 1 }, [{ ...p, id: 'b', x: 1.1, y: 1 }]), true));
test('ignores pots in other zones', () =>
  assert.equal(overlaps({ ...p, x: 1, y: 1 }, [{ ...p, id: 'b', zoneId: 'other', x: 1, y: 1 }]), false));
