// Pure maths and reference data behind the Calculator page: pot volumes by shape, how big
// a pot a plant needs, soil mix recipes and spray/feed dilution. Lengths are in cm and
// volumes in litres, so the page can convert for display without touching the sums.
import { CATALOG, type CatalogPlant, type Kind } from './data/catalog.ts';
import { PLANT_NAMES } from './data/plant-names.ts';
import { normalize } from './suggest.ts';

// ---------- Pot volume ----------

export type PotShape = 'cylinder' | 'tapered' | 'cuboid' | 'tapered-box' | 'bowl';
export type PotDims = {
  diameter?: number;
  top?: number;
  bottom?: number;
  length?: number;
  width?: number;
  topLength?: number;
  topWidth?: number;
  bottomLength?: number;
  bottomWidth?: number;
  height?: number;
};

export const POT_SHAPES: { id: PotShape; label: string; hint: string; fields: (keyof PotDims)[] }[] = [
  {
    id: 'cylinder',
    label: 'Cylinder',
    hint: 'Straight-sided round pots, grow bags, drums and buckets.',
    fields: ['diameter', 'height'],
  },
  {
    id: 'tapered',
    label: 'Tapered round',
    hint: 'The usual clay or plastic pot, wider at the top than the base.',
    fields: ['top', 'bottom', 'height'],
  },
  {
    id: 'cuboid',
    label: 'Rectangular',
    hint: 'Straight-sided troughs, crates and raised beds.',
    fields: ['length', 'width', 'height'],
  },
  {
    id: 'tapered-box',
    label: 'Tapered square',
    hint: 'Square or oblong planters that narrow towards the base.',
    fields: ['topLength', 'topWidth', 'bottomLength', 'bottomWidth', 'height'],
  },
  {
    id: 'bowl',
    label: 'Bowl',
    hint: 'Hanging baskets and shallow round bowls.',
    fields: ['diameter', 'height'],
  },
];

export const DIM_LABELS: Record<keyof PotDims, string> = {
  diameter: 'Inside diameter',
  top: 'Top, inside diameter',
  bottom: 'Bottom, inside diameter',
  length: 'Inside length',
  width: 'Inside width',
  topLength: 'Top length',
  topWidth: 'Top width',
  bottomLength: 'Bottom length',
  bottomWidth: 'Bottom width',
  height: 'Inside depth',
};

const need = (d: PotDims, keys: (keyof PotDims)[]) =>
  keys.map((k) => {
    const v = d[k];
    if (v === undefined || !Number.isFinite(v) || v <= 0)
      throw Error(`Enter the ${DIM_LABELS[k].toLowerCase()}`);
    return v;
  });

/** Volume in litres of a pot measured on the inside, in cm. */
export function shapeVolume(shape: PotShape, d: PotDims): number {
  const shapeInfo = POT_SHAPES.find((s) => s.id === shape);
  if (!shapeInfo) throw Error('Pick a pot shape');
  const v = need(d, shapeInfo.fields);
  let cm3: number;
  switch (shape) {
    case 'cylinder': {
      const [dia, h] = v;
      cm3 = (Math.PI * dia * dia * h) / 4;
      break;
    }
    case 'tapered': {
      const [t, b, h] = v;
      cm3 = (Math.PI * h * (t * t + t * b + b * b)) / 12;
      break;
    }
    case 'cuboid': {
      const [l, w, h] = v;
      cm3 = l * w * h;
      break;
    }
    case 'tapered-box': {
      // Prismatoid rule: exact for sides that slope in straight lines.
      const [tl, tw, bl, bw, h] = v;
      cm3 = (h / 6) * (tl * tw + bl * bw + (tl + bl) * (tw + bw));
      break;
    }
    case 'bowl': {
      // A spherical cap: rim diameter and depth. Deeper than a hemisphere is not a bowl.
      const [dia, h] = v;
      if (h > dia / 2 + 1e-9) throw Error('A bowl is no deeper than half its width; use Cylinder or Tapered');
      const a = dia / 2;
      cm3 = (Math.PI * h * (3 * a * a + h * h)) / 6;
      break;
    }
  }
  return cm3 / 1000;
}

/** Litres of potting mix to fill a pot, leaving about 2.5 cm at the top for watering. */
export function fillLitres(shape: PotShape, d: PotDims): number {
  const h = d.height ?? 0;
  const gap = Math.min(2.5, h * 0.1);
  if (shape === 'cylinder' || shape === 'cuboid') return shapeVolume(shape, { ...d, height: h - gap });
  // Tapered and bowl shapes lose the widest slice: scale by the volume below the gap.
  return shapeVolume(shape, d) * (1 - (gap / h) * 1.1);
}

/** The deepest point of the pot, cm: what roots can reach. */
export const potDepth = (d: PotDims) => d.height ?? 0;

// ---------- How big a pot a plant needs ----------

export type PlantKindInfo = {
  /** Display name, e.g. "Mango". */
  name: string;
  kind?: Kind;
  catalog?: CatalogPlant;
};

export type PotNeeds = {
  name: string;
  minLitres: number;
  minDepth: number;
  /** A tree or large shrub that keeps outgrowing its pot. */
  big: boolean;
  /** Normally a ground tree: a pot only suits a dwarf or bonsai. */
  groundTree: boolean;
  basis: string;
};

const KIND_DEFAULTS: Record<Kind, number> = {
  Fruit: 40,
  Vegetable: 12,
  Herb: 5,
  Flower: 8,
  Ornamental: 10,
  Climber: 20,
};
/** Roots that go straight down need depth more than width. */
const DEEP_ROOTS: [RegExp, number][] = [
  [/carrot|gajar|radish|mooli|parsnip|beetroot|chukandar/, 30],
  [/tomato|tamatar|brinjal|baingan|okra|bhindi|chilli|mirch|capsicum/, 30],
  [/gourd|lauki|tori|karela|cucumber|kheera|pumpkin|kaddu/, 30],
  [/sweet potato|shakarkandi|potato|aloo\b|ginger|adrak|turmeric|haldi/, 30],
];
/** Trees that are normally grown in the ground; a pot keeps them dwarf at best. */
const GROUND_TREES =
  /coconut|nariyal|jackfruit|kathal|neem|peepal|pipal|banyan|bargad|tamarind|imli|teak|eucalyptus|gulmohar|ashoka|mahua|arjun/;

const depthFor = (litres: number) =>
  litres >= 60 ? 40 : litres >= 40 ? 35 : litres >= 20 ? 30 : litres >= 10 ? 25 : litres >= 5 ? 20 : 15;

/** Find a plant in the bundled care catalogue or name directory. */
export function lookupPlant(name: string): PlantKindInfo | undefined {
  const n = normalize(name);
  if (!n) return undefined;
  const matches = (p: { name: string; aliases: string[]; scientific: string }) =>
    [p.name, ...p.aliases, p.scientific].some((a) => normalize(a) === n);
  const c = CATALOG.find(matches);
  if (c) return { name: c.name, kind: c.kind, catalog: c };
  const d = PLANT_NAMES.find(matches);
  if (d) return { name: d.name, kind: d.kind };
  return undefined;
}

/** The smallest sensible pot for a plant: its care guide if it has one, else by kind. */
export function potNeeds(p: PlantKindInfo): PotNeeds {
  const text = `${p.name} ${p.catalog?.aliases.join(' ') || ''} ${p.catalog?.scientific || ''}`.toLowerCase();
  const minLitres = p.catalog?.potLitres ?? KIND_DEFAULTS[p.kind || 'Ornamental'];
  let minDepth = depthFor(minLitres);
  for (const [re, d] of DEEP_ROOTS) if (re.test(text)) minDepth = Math.max(minDepth, d);
  const groundTree = GROUND_TREES.test(text);
  return {
    name: p.name,
    minLitres,
    minDepth,
    big: minLitres >= 40 || groundTree,
    groundTree,
    basis: p.catalog ? 'growing guide' : p.kind ? `typical ${p.kind.toLowerCase()}` : 'general plants',
  };
}

/** Common Indian pot and grow-bag sizes, diameter × height in inches. */
export const STANDARD_POTS: [number, number][] = [
  [6, 6],
  [8, 8],
  [10, 10],
  [12, 12],
  [14, 14],
  [15, 15],
  [18, 15],
  [18, 18],
  [20, 20],
  [24, 18],
  [24, 24],
  [30, 24],
  [36, 24],
];
const IN = 2.54;

/** The smallest standard pot that holds enough mix and is deep enough. */
export function suggestPot(n: Pick<PotNeeds, 'minLitres' | 'minDepth'>) {
  for (const [d, h] of STANDARD_POTS) {
    const dims = { diameter: d * IN, height: h * IN };
    const litres = fillLitres('cylinder', dims);
    if (litres >= n.minLitres && dims.height >= n.minDepth)
      return { ...dims, litres, inches: [d, h] as const };
  }
  const [d, h] = STANDARD_POTS[STANDARD_POTS.length - 1];
  const dims = { diameter: d * IN, height: h * IN };
  return { ...dims, litres: fillLitres('cylinder', dims), inches: [d, h] as const };
}

export type PotCheck = { level: 'ok' | 'warn' | 'alert'; text: string };

/** Compare a pot with what the plant needs. Big plants always get a heads-up. */
export function checkPot(
  n: PotNeeds,
  litres: number,
  depth: number,
  cm: (n: number) => string = (n) => `${Math.round(n)} cm`,
): PotCheck[] {
  const out: PotCheck[] = [];
  const small = litres < n.minLitres;
  if (small)
    out.push({
      level: litres < n.minLitres * 0.6 ? 'alert' : 'warn',
      text: `Too small for ${n.name}: it needs at least ${n.minLitres} L of mix, this pot holds about ${litres.toFixed(1)} L.`,
    });
  if (depth < n.minDepth)
    out.push({
      level: 'warn',
      text: `Too shallow for ${n.name}: roots need at least ${cm(n.minDepth)} of depth, this pot is ${cm(depth)} deep.`,
    });
  if (n.groundTree)
    out.push({
      level: 'warn',
      text: `${n.name} is normally a ground tree. In a pot it stays small and fruits less; choose a dwarf or grafted variety and the biggest container you can manage.`,
    });
  else if (n.big)
    out.push({
      level: 'warn',
      text: `${n.name} needs a big pot and keeps growing: plan to move it up a size every year or two.`,
    });
  if (!small && depth >= n.minDepth)
    out.push({
      level: 'ok',
      text: `Big enough for ${n.name} (needs ${n.minLitres} L and ${cm(n.minDepth)} of depth).`,
    });
  return out;
}

// ---------- Soil mix ----------

export const MIX_PARTS = [
  'Garden soil',
  'Compost or vermicompost',
  'Cocopeat',
  'Perlite',
  'Coarse sand',
] as const;
export type Recipe = { id: string; label: string; parts: number[]; why: string };

export const RECIPES: Recipe[] = [
  {
    id: 'fruit',
    label: 'Fruit trees',
    parts: [40, 30, 20, 10, 0],
    why: 'Holds a tree upright and stays open for years; soil gives weight, compost feeds.',
  },
  {
    id: 'citrus',
    label: 'Citrus',
    parts: [40, 25, 15, 10, 10],
    why: 'Citrus hates wet feet: extra perlite and sand drain fast.',
  },
  {
    id: 'vegetable',
    label: 'Vegetables',
    parts: [30, 40, 30, 0, 0],
    why: 'Rich and moisture-holding for fast, hungry crops.',
  },
  {
    id: 'herb',
    label: 'Herbs and greens',
    parts: [30, 35, 25, 10, 0],
    why: 'Light and fertile, drains well so roots don’t rot.',
  },
  {
    id: 'flower',
    label: 'Flowers',
    parts: [40, 30, 30, 0, 0],
    why: 'Balanced mix that holds water between summer waterings.',
  },
  {
    id: 'succulent',
    label: 'Succulents and cacti',
    parts: [30, 10, 0, 20, 40],
    why: 'Gritty and fast-draining; very little compost.',
  },
  {
    id: 'general',
    label: 'General purpose',
    parts: [40, 30, 20, 10, 0],
    why: 'A safe all-round potting mix.',
  },
];

const SUCCULENT =
  /aloe|cactus|adenium|desert rose|snake plant|sansevieria|jade|portulaca|succulent|agave|euphorbia/;
const CITRUS = /lemon|lime|citrus|orange|mosambi|kinnow|mandarin|kumquat|nimbu|santra|pomelo/;

/** The recipe that suits a plant. */
export function recipeFor(p?: PlantKindInfo): Recipe {
  const r = (id: string) => RECIPES.find((x) => x.id === id)!;
  if (!p) return r('general');
  const text = `${p.name} ${p.catalog?.aliases.join(' ') || ''} ${p.catalog?.scientific || ''}`.toLowerCase();
  if (SUCCULENT.test(text)) return r('succulent');
  if (CITRUS.test(text)) return r('citrus');
  switch (p.kind) {
    case 'Fruit':
      return r('fruit');
    case 'Vegetable':
    case 'Climber':
      return r('vegetable');
    case 'Herb':
      return r('herb');
    case 'Flower':
      return r('flower');
    default:
      return r('general');
  }
}

// ---------- Dilution ----------

/**
 * Product to add for a given amount of water, from the label rate
 * ("amount per labelLitres litres"). Returns the same unit as the label.
 */
export function dose(amount: number, labelLitres: number, water: number) {
  for (const n of [amount, labelLitres, water])
    if (!Number.isFinite(n) || n <= 0) throw Error('Enter the label rate and the water as positive numbers');
  return (amount / labelLitres) * water;
}

/** Common sprayer and watering-can sizes, litres. */
export const SPRAYERS = [1, 2, 5, 10, 16];
