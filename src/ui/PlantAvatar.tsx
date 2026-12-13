import type { Plant } from '../model';

const palette = ['#557553', '#b4532a', '#35637f', '#8b6448', '#a3485e', '#c98a17', '#2f4a38'];
const hue = (s: string) => palette[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length];

export function PlantAvatar({ plant, large = false }: { plant: Plant; large?: boolean }) {
  const photo = plant.photos?.filter((p) => p.url).at(-1);
  return (
    <span
      className={large ? 'avatar lg' : 'avatar'}
      style={{ background: hue(plant.species || plant.name) }}
      aria-hidden="true"
    >
      {photo ? <img src={photo.url} alt="" /> : (plant.name.trim()[0] || '?').toUpperCase()}
    </span>
  );
}
