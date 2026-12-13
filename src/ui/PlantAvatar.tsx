import type { Plant } from '../model';
import type { Kind } from '../data/catalog';
import { catalogById } from '../data/catalog';
import { PLANT_NAMES } from '../data/plant-names';
import { artFor, artTone, type ArtKey } from '../plant-art-match';
import { PlantArt } from './PlantArt';

const byName = new Map<string, Kind>();
for (const n of PLANT_NAMES)
  for (const label of [n.name, ...n.aliases]) byName.set(label.toLowerCase(), n.kind);

/** The illustration for a plant in the garden, from its guide entry, names and kind. */
export function plantArtKey(p: Pick<Plant, 'catalogId' | 'name' | 'species'>): ArtKey {
  const guide = p.catalogId ? catalogById.get(p.catalogId) : undefined;
  const kind = guide?.kind || byName.get(p.species?.toLowerCase()) || byName.get(p.name?.toLowerCase());
  return artFor({ catalogId: p.catalogId, name: p.name, species: p.species, kind });
}

type Size = 'sm' | 'md' | 'lg';
const px: Record<Size, number> = { sm: 26, md: 36, lg: 70 };

/** Tile showing an illustration of the plant, or its latest photo when one exists. */
export function ArtTile({ art, size = 'md' }: { art: ArtKey; size?: Size }) {
  return (
    <span className={`avatar avatar-${size}`} data-tone={artTone(art)} aria-hidden="true">
      <PlantArt art={art} size={px[size]} />
    </span>
  );
}

export function PlantAvatar({ plant, large = false }: { plant: Plant; large?: boolean }) {
  const photo = plant.photos?.filter((p) => p.url).at(-1);
  const size = large ? 'lg' : 'md';
  if (photo)
    return (
      <span className={`avatar avatar-${size} has-photo`} aria-hidden="true">
        <img src={photo.url} alt="" />
      </span>
    );
  return <ArtTile art={plantArtKey(plant)} size={size} />;
}
