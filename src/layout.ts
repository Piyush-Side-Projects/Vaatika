import type { Plant, Zone } from './model';
export function radius(p: Plant) {
  return (p.potDiameter ?? 30) / 200;
}
export function position(p: Plant, z: Zone, x: number, y: number, grid = 0) {
  const r = radius(p);
  if (
    ![x, y, z.width, z.length, r, grid].every(Number.isFinite) ||
    r <= 0 ||
    grid < 0 ||
    z.width < 2 * r ||
    z.length < 2 * r
  )
    throw Error('Pot cannot fit in zone');
  const snap = (n: number) => (grid ? Math.round(n / grid) * grid : n);
  return { x: Math.max(r, Math.min(z.width - r, snap(x))), y: Math.max(r, Math.min(z.length - r, snap(y))) };
}
export function overlaps(p: Plant, others: Plant[]) {
  return others.some(
    (q) =>
      q.id !== p.id &&
      !q.archived &&
      q.zoneId === p.zoneId &&
      p.x != null &&
      p.y != null &&
      q.x != null &&
      q.y != null &&
      Math.hypot(p.x - q.x, p.y - q.y) < radius(p) + radius(q) - 1e-8,
  );
}
