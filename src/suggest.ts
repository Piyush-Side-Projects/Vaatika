// Typeahead matching for the Add Plant form: bundled catalogue, plants already in
// the garden, and (optionally) botanical names from GBIF.
import { CATALOG, type CatalogPlant } from './data/catalog.ts';
import type { Plant } from './model.ts';

export type Suggestion =
  | { source: 'catalog'; score: number; plant: CatalogPlant; matched: string }
  | { source: 'garden'; score: number; plant: Plant; matched: string }
  | { source: 'gbif'; score: number; scientific: string; family?: string; key: number };

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Damerau-free Levenshtein distance, capped for speed. */
function distance(a: string, b: string, cap = 3) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > cap) return cap + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** 0 = no match; higher is better. */
export function scoreName(query: string, name: string) {
  const q = normalize(query);
  const n = normalize(name);
  if (!q || !n) return 0;
  if (n === q) return 100;
  if (n.startsWith(q)) return 90 - Math.min(20, n.length - q.length);
  const words = n.split(' ');
  if (words.some((w) => w.startsWith(q))) return 75;
  if (n.includes(q)) return 60;
  if (q.length >= 4) {
    // Typo tolerance against the whole name and each word ("pomegranite", "tamater").
    const tolerance = q.length >= 7 ? 2 : 1;
    const d = Math.min(distance(q, n), ...words.map((w) => distance(q, w.slice(0, q.length + 1))));
    if (d <= tolerance) return 50 - d * 10;
  }
  return 0;
}

function bestOf(query: string, names: string[]) {
  let best = { score: 0, matched: '' };
  for (const name of names) {
    const score = scoreName(query, name);
    if (score > best.score) best = { score, matched: name };
  }
  return best;
}

export function suggestPlants(query: string, garden: Plant[] = [], limit = 8): Suggestion[] {
  if (normalize(query).length < 2) return [];
  const catalog: Suggestion[] = CATALOG.map((plant) => ({
    source: 'catalog' as const,
    plant,
    ...bestOf(query, [plant.name, ...plant.aliases, plant.scientific]),
  })).filter((s) => s.score > 0);
  const own: Suggestion[] = garden
    .filter((p) => !p.archived)
    .map((plant) => ({
      source: 'garden' as const,
      plant,
      // Garden matches rank just below an equally good catalogue match.
      ...bestOf(query, [plant.name, plant.species, plant.variety || '']),
    }))
    .filter((s) => s.score > 0)
    .map((s) => ({ ...s, score: s.score - 1 }));
  return [...catalog, ...own].sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Plants already in the garden that share a catalogue entry or species with the chosen one. */
export function similarInGarden(garden: Plant[], catalogId?: string, species?: string) {
  const s = normalize(species || '');
  return garden.filter(
    (p) => !p.archived && ((catalogId && p.catalogId === catalogId) || (s && normalize(p.species) === s)),
  );
}

type GbifResult = {
  key: number;
  scientificName: string;
  canonicalName?: string;
  rank?: string;
  family?: string;
};

/** Botanical name lookup for plants outside the bundled catalogue. GBIF is free and needs no key. */
export async function searchGbif(query: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const q = new URLSearchParams({ q: query.trim(), limit: '8', highertaxonKey: '6' }); // 6 = Plantae
  const res = await fetch(`https://api.gbif.org/v1/species/suggest?${q}`, { signal });
  if (!res.ok) throw new Error(`Plant lookup returned ${res.status}`);
  const json = (await res.json()) as GbifResult[];
  const seen = new Set<string>();
  return json
    .filter(
      (r) => (r.rank === 'SPECIES' || r.rank === 'VARIETY' || r.rank === 'SUBSPECIES') && r.canonicalName,
    )
    .filter((r) => !seen.has(r.canonicalName!) && seen.add(r.canonicalName!))
    .slice(0, 4)
    .map((r) => ({
      source: 'gbif' as const,
      score: 10,
      scientific: r.canonicalName!,
      family: r.family,
      key: r.key,
    }));
}
