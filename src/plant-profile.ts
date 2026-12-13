import type { Plant, Zone } from './model';
export const speciesPresets = [
  'Lemon',
  'Kagzi lime',
  'Guava',
  'Pomegranate',
  'Mango',
  'Star fruit',
  'Cherry',
  'Papaya',
  'Fig',
  'Sapodilla',
  'Other',
];
export const stages = ['Unknown', 'Seedling', 'Vegetative', 'Flowering', 'Fruiting', 'Dormant'];
export function parseProfile(f: FormData, zones: Zone[], id: string): Plant {
  const v = (k: string) => String(f.get(k) || '').trim();
  const num = (k: string, min: number, max: number) => {
    if (!v(k)) return undefined;
    const n = Number(v(k));
    if (!Number.isFinite(n) || n < min || n > max) throw Error('Invalid ' + k);
    return n;
  };
  if (!v('name') || !v('species') || !zones.some((z) => z.id === v('zoneId')) || !stages.includes(v('stage')))
    throw Error('Name, species, valid zone and stage required');
  const plantedOn = v('plantedOn');
  if (
    plantedOn &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(plantedOn) ||
      Number.isNaN(Date.parse(plantedOn)) ||
      plantedOn > new Date().toISOString().slice(0, 10))
  )
    throw Error('Invalid planting date');
  return {
    id,
    name: v('name'),
    species: v('species'),
    zoneId: v('zoneId'),
    stage: v('stage'),
    variety: v('variety'),
    plantedOn,
    potLitres: num('potLitres', 0.1, 100000),
    potDiameter: num('potDiameter', 0.1, 10000),
    soilPh: num('soilPh', 0, 14),
    soilMix: v('soilMix'),
    sunlight: v('sunlight'),
    notes: v('notes'),
  };
}
