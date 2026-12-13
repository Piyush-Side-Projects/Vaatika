// Typeahead matching for the Add Plant form. Local sources answer instantly and work
// offline: the care catalogue (plants with a growing guide), a much wider directory of
// plant names, and plants already in the garden. A live lookup (iNaturalist common names,
// falling back to GBIF botanical names) fills in anything the bundled lists miss.
import { CATALOG, type CatalogPlant } from './data/catalog.ts';
import { PLANT_NAMES, type NamedPlant } from './data/plant-names.ts';
import type { Plant } from './model.ts';

export type OnlinePlant = { name?: string; scientific: string; detail?: string; key: string };

export type Suggestion =
  | { source: 'catalog'; score: number; plant: CatalogPlant; matched: string }
  | { source: 'directory'; score: number; plant: NamedPlant; matched: string }
  | { source: 'garden'; score: number; plant: Plant; matched: string }
  | ({ source: 'online'; score: number } & OnlinePlant);

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Scientific name reduced to genus + species, for spotting the same plant across sources. */
const speciesKey = (scientific: string) => normalize(scientific).split(' ').slice(0, 2).join(' ');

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

/** 0 = no match; higher is better. Whole-name prefix > word prefix > substring > typo. */
export function scoreName(query: string, name: string) {
  const q = normalize(query);
  const n = normalize(name);
  if (!q || !n) return 0;
  if (n === q) return 100;
  if (n.startsWith(q)) return 90 - Math.min(5, Math.floor((n.length - q.length) / 2));
  const words = n.split(' ');
  if (words.some((w) => w.startsWith(q))) return 75 - Math.min(5, words.length - 1);
  const terms = q.split(' ');
  // Several words typed in any order, each starting a word of the name ("apple wood").
  if (terms.length > 1 && terms.every((t) => words.some((w) => w.startsWith(t)))) return 70;
  if (n.includes(q)) return 60;
  if (q.length >= 4) {
    // Typo tolerance against the whole name, then the start of each word ("pomegranite", "tamater", "aple").
    const tolerance = q.length >= 7 ? 2 : 1;
    const whole = distance(q, n);
    if (whole <= tolerance) return 50 - whole * 10;
    // Only words with the same first letter: people rarely mistype the first letter.
    const d = Math.min(
      tolerance + 1,
      ...words
        .filter((w) => w[0] === q[0])
        .map((w) => Math.min(distance(q, w), distance(q, w.slice(0, q.length)))),
    );
    if (d <= tolerance) return 45 - d * 10;
  }
  return 0;
}

/** Best match over a plant's names; the first name is its own, so it wins a tie with an alias. */
function bestOf(query: string, names: string[]) {
  let best = { score: 0, matched: '' };
  for (const [i, name] of names.entries()) {
    const score = scoreName(query, name) - (i > 0 ? 1 : 0);
    if (score > best.score) best = { score, matched: name };
  }
  return best;
}

const label = (s: Suggestion) => (s.source === 'online' ? s.name || s.scientific : s.plant.name);

export function suggestPlants(query: string, garden: Plant[] = [], limit = 15): Suggestion[] {
  if (normalize(query).length < 2) return [];
  const catalog: Suggestion[] = CATALOG.map((plant) => ({
    source: 'catalog' as const,
    plant,
    ...bestOf(query, [plant.name, ...plant.aliases, plant.scientific]),
  }))
    .filter((s) => s.score > 0)
    // Plants with a care guide are the commonly grown ones: rank them a little higher.
    .map((s) => ({ ...s, score: s.score + 3 }));
  const directory: Suggestion[] = PLANT_NAMES.map((plant) => ({
    source: 'directory' as const,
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
    .map((s) => ({ ...s, score: s.score + 1 }));

  const ranked = [...catalog, ...directory].sort(
    (a, b) => b.score - a.score || label(a).length - label(b).length || label(a).localeCompare(label(b)),
  );
  // The same plant can sit in both lists, or twice under different names (Bael / Wood apple):
  // keep only its best-scoring entry.
  const seen = new Set<string>();
  const plants = ranked.filter((s) => {
    if (s.source === 'garden' || s.source === 'online') return true;
    const keys = [
      `n:${normalize(s.plant.name)}`,
      ...(s.plant.scientific.includes(' ') ? [`s:${speciesKey(s.plant.scientific)}`] : []),
    ];
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
  const all = [...plants, ...own].sort((a, b) => b.score - a.score);
  // Typo guesses are only useful when nothing matches the letters as typed.
  const fuzzy = (s: Suggestion) => s.score < 50;
  return (all.some((s) => !fuzzy(s)) ? all.filter((s) => !fuzzy(s)) : all).slice(0, limit);
}

/** Drop online results that repeat a plant already suggested from the bundled lists. */
export function withoutDuplicates(online: Suggestion[], local: Suggestion[]) {
  const names = new Set<string>();
  const species = new Set<string>();
  for (const s of local) {
    if (s.source === 'online') continue;
    names.add(normalize(s.plant.name));
    if (s.source !== 'garden') species.add(speciesKey(s.plant.scientific));
  }
  return online.filter(
    (s) =>
      s.source === 'online' && !species.has(speciesKey(s.scientific)) && !names.has(normalize(s.name || '')),
  );
}

/** Plants already in the garden that share a catalogue entry or species with the chosen one. */
export function similarInGarden(garden: Plant[], catalogId?: string, species?: string) {
  const s = normalize(species || '');
  return garden.filter(
    (p) => !p.archived && ((catalogId && p.catalogId === catalogId) || (s && normalize(p.species) === s)),
  );
}

type InatTaxon = {
  id: number;
  name: string;
  rank?: string;
  preferred_common_name?: string;
  matched_term?: string;
  is_active?: boolean;
};

type GbifResult = {
  key: number;
  canonicalName?: string;
  rank?: string;
  family?: string;
};

const PLANT_RANKS = new Set(['species', 'subspecies', 'variety', 'form', 'hybrid', 'genus']);
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Common-name search from iNaturalist: free, no key, matches partial words ("appl" finds
 * apple, custard apple, wood apple) and is limited to the plant kingdom (taxon 47126).
 */
export async function searchInaturalist(query: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const q = new URLSearchParams({ q: query.trim(), taxon_id: '47126', per_page: '15', locale: 'en' });
  const res = await fetch(`https://api.inaturalist.org/v1/taxa/autocomplete?${q}`, { signal });
  if (!res.ok) throw new Error(`Plant lookup returned ${res.status}`);
  const json = (await res.json()) as { results?: InatTaxon[] };
  return (json.results || [])
    .filter((t) => t.name && t.is_active !== false && PLANT_RANKS.has((t.rank || '').toLowerCase()))
    .map((t) => {
      const name = t.preferred_common_name ? title(t.preferred_common_name) : undefined;
      // Show the alternative name that matched ("Bael" for Aegle marmelos) when it differs.
      const alt =
        t.matched_term &&
        normalize(t.matched_term) !== normalize(name || '') &&
        normalize(t.matched_term) !== normalize(t.name)
          ? title(t.matched_term)
          : '';
      return {
        source: 'online' as const,
        score: scoreName(query, t.matched_term || name || t.name) || 10,
        name,
        scientific: t.name,
        detail: [t.name, alt].filter(Boolean).join(' · '),
        key: `inat:${t.id}`,
      };
    })
    .sort((a, b) => b.score - a.score);
}

/** Botanical name lookup from GBIF, used when iNaturalist cannot be reached. */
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
      source: 'online' as const,
      score: 10,
      scientific: r.canonicalName!,
      detail: r.family,
      key: `gbif:${r.key}`,
    }));
}

/** Live lookup for plants beyond the bundled lists: iNaturalist, else GBIF. */
export async function searchOnline(query: string, signal?: AbortSignal): Promise<Suggestion[]> {
  try {
    return await searchInaturalist(query, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    return searchGbif(query, signal);
  }
}
