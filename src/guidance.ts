// Per-plant daily inspection guidance. Rule based and offline: it combines what kind of
// plant it is, its age and stage, the month (Indian seasons), the plant's own care log,
// recent pest notes and its pot size. Nothing here is a prescription; every line says
// what to check and why.
import type { Garden, Plant } from './model.ts';
import { CATALOG, catalogById, type CatalogPlant } from './data/catalog.ts';

export type Season = 'winter' | 'spring' | 'summer' | 'monsoon' | 'autumn';
export type Tip = {
  /** What the tip is about, for an icon or grouping. */
  topic: 'water' | 'feed' | 'pest' | 'prune' | 'season' | 'age' | 'stage' | 'pot' | 'log';
  /** act: something to do or avoid today. check: look before acting. info: context. */
  level: 'act' | 'check' | 'info';
  text: string;
};
export type Guidance = {
  /** Short facts the advice was built from, e.g. "Mango · 4 yr 5 mo · Flowering · Winter". */
  basis: string[];
  tips: Tip[];
};

const DAY = 86400000;
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** Broad Indian seasons by month (plains). */
export function seasonOf(date: string): Season {
  const m = Number(date.slice(5, 7));
  if (m === 12 || m <= 1) return 'winter';
  if (m <= 3) return 'spring';
  if (m <= 6) return 'summer';
  if (m <= 9) return 'monsoon';
  return 'autumn';
}
const SEASON_LABEL: Record<Season, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Hot season',
  monsoon: 'Monsoon',
  autumn: 'Post-monsoon',
};

type Group =
  | 'citrus'
  | 'mango'
  | 'guava'
  | 'pomegranate'
  | 'fig'
  | 'papaya'
  | 'sapodilla'
  | 'jamun'
  | 'mulberry'
  | 'starfruit'
  | 'amla'
  | 'neem'
  | 'banana'
  | 'fruit'
  | 'vegetable'
  | 'herb'
  | 'flower'
  | 'other';

const GROUPS: [Group, RegExp][] = [
  ['citrus', /lemon|lime|citrus|orange|mosambi|kinnow|narangi|mandarin|kumquat|nimbu|santra/],
  ['mango', /mango|aam\b/],
  ['guava', /guava|amrood|amrud|psidium/],
  ['pomegranate', /pomegranate|anar\b/],
  ['fig', /\bfig\b|anjeer|anjir|ficus carica/],
  ['papaya', /papaya|papita/],
  ['sapodilla', /sapodilla|chikoo|chiku|sapota/],
  ['jamun', /jamun|java plum|syzygium cumini/],
  ['mulberry', /mulberry|shahtoot|morus/],
  ['starfruit', /star ?fruit|carambola|kamrakh/],
  ['amla', /amla|aonla|indian gooseberry|phyllanthus emblica/],
  ['neem', /\bneem\b|azadirachta/],
  ['banana', /banana|kela\b/],
];

/** The catalogue entry for a plant: its saved link, or a name match. */
export function catalogFor(p: Plant): CatalogPlant | undefined {
  if (p.catalogId && catalogById.has(p.catalogId)) return catalogById.get(p.catalogId);
  const match = (s?: string) => {
    const name = (s || '').trim().toLowerCase();
    return name
      ? CATALOG.find((c) => [c.name, ...c.aliases].some((a) => a.toLowerCase() === name))
      : undefined;
  };
  return match(p.species) || match(p.name);
}

export function groupOf(p: Plant, c = catalogFor(p)): Group {
  // Species (and its catalogue entry) first; the plant's own name only if that says nothing.
  const texts = [[p.species, c?.name, c?.scientific, ...(c?.aliases || [])].join(' '), p.name];
  for (const text of texts) for (const [g, re] of GROUPS) if (re.test(text.toLowerCase())) return g;
  if (c?.kind === 'Fruit') return 'fruit';
  if (c?.kind === 'Vegetable') return 'vegetable';
  if (c?.kind === 'Herb') return 'herb';
  if (c?.kind === 'Flower') return 'flower';
  return 'other';
}

/** Months (1-12) when a group rests and should not be fed or pruned hard. */
const REST: Partial<Record<Group, number[]>> = {
  fig: [12, 1],
  mulberry: [12, 1],
  pomegranate: [12, 1],
  mango: [12, 1],
  citrus: [12, 1],
  jamun: [12, 1],
  amla: [5, 6],
};
/** Months when pruning suits the group. */
const PRUNE: Partial<Record<Group, number[]>> = {
  mango: [7, 8, 9],
  guava: [3, 4, 5, 9],
  pomegranate: [12, 1, 2],
  fig: [12, 1, 2],
  mulberry: [5, 6],
  citrus: [2, 3, 9],
  jamun: [8, 9],
  amla: [3, 4],
};

/** Seasonal notes per group: what to look at this time of year and why. */
function seasonal(g: Group, month: number, season: Season): string[] {
  const m = (...ms: number[]) => ms.includes(month);
  switch (g) {
    case 'citrus':
      if (season === 'monsoon')
        return [
          'Monsoon is peak time for leaf miner and canker: look at the new flush for silvery trails or corky spots.',
        ];
      if (season === 'winter')
        return [
          'Citrus slows down in the cold. Yellowing between the veins now is usually cold roots or wet soil, not hunger, so do not add extra fertilizer for it.',
        ];
      if (season === 'spring')
        return [
          'Spring flush and blossom: check new shoots for aphids and keep moisture even so flowers set.',
        ];
      if (season === 'summer')
        return [
          'In the heat, uneven watering makes young fruit drop. Do not let the pot dry out completely.',
        ];
      return ['Fruit is sizing up: keep watering even to avoid split fruit, and hold back heavy nitrogen.'];
    case 'mango':
      if (m(12, 1))
        return [
          'Before flowering: keep the soil on the dry side and skip nitrogen so the tree makes flower buds rather than new leaves. Look for swelling buds at shoot tips.',
        ];
      if (m(2, 3))
        return [
          'Flowering time: check the flower panicles for hoppers (sticky honeydew, black sooty mould) and white powdery mildew. Avoid watering over the flowers.',
        ];
      if (m(4, 5, 6))
        return [
          'Fruit is growing: water regularly so fruit does not drop, and on a young potted tree thin it to a few fruits. Watch for fruit fly near ripening.',
        ];
      if (m(7, 8, 9))
        return [
          'After harvest is the time to prune crowded or dead shoots and feed for the new flush. Black spots on leaves in the rain may be anthracnose.',
        ];
      return ['New leaves are hardening off. A light feed is fine now, then taper off before winter.'];
    case 'guava':
      if (m(7, 8, 9))
        return [
          'Rainy-season fruit attracts fruit fly: check for pin-prick marks and bag fruits you want to keep. Make sure the pot drains.',
        ];
      if (m(10, 11, 12, 1, 2))
        return [
          'Winter crop gives the best guavas: look for mealybug on stems and fruit, and pick when the skin turns pale.',
        ];
      return [
        'After the winter crop, light pruning makes new shoots that carry the next flowers. Water well in the heat.',
      ];
    case 'pomegranate':
      if (m(12, 1))
        return ['Semi-dormant now: a good time to remove suckers from the base and crossing branches.'];
      if (m(2, 3))
        return [
          'New growth and the main flowering: keep watering steady and look for aphids on the tender tips.',
        ];
      if (season === 'monsoon')
        return [
          'Wet weather brings bacterial blight (dark water-soaked spots) and fruit borer holes. Check fruit and leaves, and avoid wetting foliage.',
        ];
      return [
        'Uneven watering cracks pomegranate fruit: keep moisture steady rather than soaking a dry pot.',
      ];
    case 'fig':
      if (m(12, 1))
        return ['Leaf drop in winter is normal for fig. Water sparingly, and prune now while it is bare.'];
      if (m(2, 3))
        return [
          'Fig wakes up in spring: new leaves and the first fruit appear. Start feeding again once leaves open.',
        ];
      if (season === 'summer')
        return [
          'Figs in pots dry fast and drop fruit in the heat. Check moisture daily and shade the pot itself from afternoon sun.',
        ];
      if (season === 'monsoon')
        return [
          'Humid weather brings fig rust (orange dots under the leaves). Remove badly spotted leaves and keep air moving.',
        ];
      return ['Growth is slowing; pick ripe fruit as it softens and cut back watering gradually.'];
    case 'papaya':
      if (season === 'monsoon')
        return [
          'Papaya roots rot in standing water: check the stem base for soft, dark patches and make sure the pot drains freely.',
        ];
      if (season === 'winter')
        return ['Papaya dislikes cold: water less, and move the pot out of cold wind at night if you can.'];
      return [
        'Check the undersides of leaves for whitefly and mealybug, and look for curled or mottled leaves (virus); remove an infected plant early.',
      ];
    case 'sapodilla':
      return [
        season === 'monsoon'
          ? 'Sapodilla is tough, but check for scale insects on stems and let the pot drain between rains.'
          : 'Sapodilla grows slowly and flowers on and off all year. Check new buds for bud borer and give only light, occasional feeds.',
      ];
    case 'jamun':
      if (m(2, 3, 4)) return ['Flowering time: do not let the pot dry out now or the flowers will drop.'];
      if (m(5, 6, 7))
        return ['Fruiting season: water regularly and watch for fruit fly and leaf-eating caterpillars.'];
      if (season === 'winter') return ['Growth is slow in winter: water less and skip feeding.'];
      return ['Look over new leaves for leaf-roller caterpillars and keep the canopy open.'];
    case 'mulberry':
      if (m(2, 3, 4))
        return ['Fruiting time: keep it well watered and pick berries every day or two as they darken.'];
      if (m(5, 6))
        return ['After fruiting, prune hard to shape; mulberry fruits on the new growth that follows.'];
      if (season === 'monsoon')
        return ['Check for mealybug at shoot tips and leaf spot in the wet; remove spotted leaves.'];
      return ['Mulberry rests in the cold: little water, no feed. It will flower on new shoots in spring.'];
    case 'starfruit':
      if (season === 'winter')
        return [
          'Star fruit dislikes cold: yellow leaves now are often cold stress. Water less and shelter it from wind.',
        ];
      return [
        'Star fruit likes steady moisture and slightly acidic soil. Yellowing new leaves can mean the water or soil is too alkaline.',
      ];
    case 'amla':
      if (m(11, 12, 1, 2))
        return [
          'Amla fruit is maturing: pick when it turns glossy and slightly translucent. Watch for shoot gall and bark-eating caterpillar.',
        ];
      if (m(3, 4)) return ['Amla flowers with the new leaves now; keep watering steady.'];
      if (m(5, 6))
        return [
          'Leaf drop in early summer is normal for amla. Water lightly; it needs little until the rains.',
        ];
      return ['Amla is hardy: little feeding needed. Check stems for galls or webbing.'];
    case 'neem':
      return [
        'Neem is hardy and needs little. Water only when the pot is dry and shape it with light pruning.',
      ];
    case 'banana':
      return [
        season === 'winter'
          ? 'Banana slows right down in winter; water less and remove dry leaves.'
          : 'Banana is a heavy feeder and drinker: keep it moist and remove extra suckers, leaving one or two.',
      ];
    default:
      return [];
  }
}

/** Expected days between waterings this season, scaled from the summer figure. */
function waterInterval(base: number, season: Season, potCm?: number) {
  const factor = { summer: 1, spring: 1.5, autumn: 1.5, monsoon: 2.5, winter: 2.5 }[season];
  const pot = potCm != null && potCm < 30 ? 0.7 : potCm != null && potCm >= 50 ? 1.3 : 1;
  return Math.max(1, Math.round(base * factor * pot));
}

const ago = (n: number) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);
const ageText = (d: number) => {
  if (d < 60) return `${d} days`;
  const mo = Math.floor(d / 30.44);
  const y = Math.floor(mo / 12);
  return [y && `${y} yr`, mo % 12 && `${mo % 12} mo`].filter(Boolean).join(' ');
};
const FRUIT_TREES: Group[] = [
  'citrus',
  'mango',
  'guava',
  'pomegranate',
  'fig',
  'sapodilla',
  'jamun',
  'mulberry',
  'starfruit',
  'amla',
  'fruit',
];

/** Guidance for one living plant on a date. Dead plants get none. */
export function plantGuidance(g: Garden, p: Plant, date: string): Guidance {
  if (p.diedOn) return { basis: [], tips: [] };
  const c = catalogFor(p);
  const group = groupOf(p, c);
  const season = seasonOf(date);
  const month = Number(date.slice(5, 7));
  const tips: Tip[] = [];
  const add = (level: Tip['level'], topic: Tip['topic'], text: string) => tips.push({ level, topic, text });

  const log = g.care.filter((x) => x.plantId === p.id && x.date <= date);
  const last = (activity: string) =>
    log
      .filter((x) => x.activity === activity)
      .map((x) => x.date)
      .sort()
      .at(-1);
  const since = (activity: string) => {
    const d = last(activity);
    return d ? days(d, date) : undefined;
  };
  const ageDays = p.plantedOn ? days(p.plantedOn, date) : undefined;
  const flowering = p.stage === 'Flowering';
  const fruiting = p.stage === 'Fruiting';
  const resting = p.stage === 'Dormant' || (REST[group]?.includes(month) && !flowering && !fruiting);

  // Pest or disease noted in the last 30 days comes first: it is this plant's real condition.
  const pests = (g.observations || [])
    .filter((o) => o.plantId === p.id && o.kind === 'Pest' && o.date <= date && days(o.date, date) <= 30)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (pests.length) {
    const o = pests[0];
    const sprayed = since('Spray');
    add(
      'act',
      'pest',
      `You noted "${o.notes.trim().slice(0, 80)}" ${ago(days(o.date, date))}. Check the same leaves again to see if it is spreading` +
        (sprayed != null && sprayed <= days(o.date, date)
          ? `; it was sprayed ${ago(sprayed)}, so see whether that worked before spraying again.`
          : '.'),
    );
  }

  // Watering, from the plant's own log against what this kind of plant needs now.
  const watered = since('Water');
  const every = waterInterval(c?.waterDays ?? 3, season, p.potDiameter);
  if (watered == null)
    add(
      'check',
      'water',
      'No watering logged yet. Push a finger 5 cm into the soil and water only if it is dry; logging it lets this advice track it.',
    );
  else if (watered <= 1 && season !== 'summer')
    add('info', 'water', `Watered ${ago(watered)}: skip watering today unless the pot is light and dry.`);
  else if (watered >= every)
    add(
      season === 'monsoon' ? 'check' : 'act',
      'water',
      `Last watered ${ago(watered)}; in the ${SEASON_LABEL[season].toLowerCase()} this plant usually needs water about every ${every} days. Check the soil and water if the top 5 cm is dry` +
        (season === 'monsoon' ? ', unless it has rained.' : '.'),
    );
  else add('info', 'water', `Watered ${ago(watered)}; usually due about every ${every} days now.`);

  // Feeding.
  const fed = since('Fertilize');
  const feedEvery = c?.feedDays ?? 30;
  if (fed != null && fed < 14)
    add('act', 'feed', `Fed ${ago(fed)}: do not add more fertilizer yet, to avoid root burn.`);
  else if (resting)
    add('info', 'feed', 'Resting season for this plant: hold off on fertilizer until new growth starts.');
  else if (group === 'mango' && month <= 1)
    add('info', 'feed', 'Skip nitrogen until flowering is under way.');
  else if (fed == null)
    add(
      'check',
      'feed',
      `No feeding logged. Plants like this usually get a feed about every ${feedEvery} days while growing.`,
    );
  else if (fed > feedEvery * 1.25)
    add(
      'check',
      'feed',
      `Last fed ${ago(fed)}, beyond the usual ${feedEvery} days. If it is putting out new leaves, it is due a feed.`,
    );

  // Spraying.
  const sprayed = since('Spray');
  if (sprayed != null && sprayed < 7 && !pests.length)
    add('info', 'pest', `Sprayed ${ago(sprayed)}: check the result before spraying again.`);
  if (flowering)
    add(
      'act',
      'stage',
      'In flower: avoid spraying open flowers (it harms pollinators) and do not prune now.',
    );
  else if (fruiting)
    add(
      'check',
      'stage',
      'Carrying fruit: keep watering even, and look for fruit fly marks, borer holes or splitting.',
    );
  else if (p.stage === 'Seedling')
    add('check', 'stage', 'Seedling: protect it from harsh afternoon sun and do not let it dry out.');

  // Age.
  if (ageDays != null) {
    if (ageDays < 90)
      add(
        'check',
        'age',
        `Planted ${ageText(ageDays)} ago and still settling in: keep it out of harsh afternoon sun and feed only lightly.`,
      );
    else if (ageDays < 540 && FRUIT_TREES.includes(group) && (flowering || fruiting))
      add(
        'act',
        'age',
        `Only ${ageText(ageDays)} in the pot: pinch off most flowers or fruit this year so it builds roots and branches first.`,
      );
    else if (ageDays > 2 * 365 && FRUIT_TREES.includes(group)) {
      const repot = since('Repot');
      if (repot == null || repot > 2 * 365)
        add(
          'info',
          'pot',
          `In the pot for ${ageText(ageDays)} with no repotting logged. Check for roots circling out of the drain holes; repot or root-prune in the cool months if so.`,
        );
    }
  }

  // Small pots in heat.
  if (p.potDiameter != null && p.potDiameter < 30 && season === 'summer')
    add('check', 'pot', 'Small pot: it can dry out in a single hot afternoon. Check it in the evening too.');

  // A plant in flower or fruit is not pruned, whatever the calendar says.
  const notes = seasonal(group, month, season).filter(
    (t) => !((flowering || fruiting) && /prun|suckers|cut back/i.test(t)),
  );
  // Pruning window.
  const pruned = since('Prune');
  if (
    PRUNE[group]?.includes(month) &&
    !notes.some((t) => /prun/i.test(t)) &&
    !flowering &&
    !fruiting &&
    (pruned == null || pruned > 120)
  )
    add(
      'info',
      'prune',
      `This is a good month to prune ${c?.name.toLowerCase() || p.species.toLowerCase()}${pruned != null ? ` (last pruned ${ago(pruned)})` : ''}: remove dead, crossing and crowded shoots.`,
    );

  // Seasonal species notes.
  for (const text of notes) add('check', 'season', text);
  if (!notes.length && c?.problems)
    add(
      'check',
      'season',
      `Common problems for ${c.name.toLowerCase()}: ${c.problems.charAt(0).toLowerCase() + c.problems.slice(1)}.`,
    );
  if (group === 'other' && !c)
    add(
      'info',
      'log',
      'Vaatika does not know this plant yet, so this is general advice. Link it to a known plant in Edit to get specific tips.',
    );

  const rank = { act: 0, check: 1, info: 2 };
  tips.sort((a, b) => rank[a.level] - rank[b.level]);
  const basis = [
    p.variety ? `${p.species} · ${p.variety}` : p.species,
    ageDays != null ? ageText(ageDays) : '',
    p.stage !== 'Unknown' ? p.stage : '',
    SEASON_LABEL[season],
    watered != null ? `watered ${ago(watered)}` : '',
  ].filter(Boolean);
  return { basis, tips };
}
