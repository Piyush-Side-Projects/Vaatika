// Chooses which bundled illustration represents a plant. Pure data so it can be unit tested;
// the drawings themselves live in src/ui/PlantArt.tsx.
import type { Kind } from './data/catalog.ts';

export const ART_KEYS = [
  // fruit
  'pomegranate',
  'mango',
  'lemon',
  'orange',
  'guava',
  'papaya',
  'banana',
  'fig',
  'chikoo',
  'starfruit',
  'berries',
  'grapes',
  'dragonfruit',
  'strawberry',
  'custardapple',
  'amla',
  'apple',
  'coconut',
  'jackfruit',
  'pineapple',
  'watermelon',
  // vegetables
  'tomato',
  'chilli',
  'capsicum',
  'brinjal',
  'okra',
  'greens',
  'radish',
  'carrot',
  'gourd',
  'bittergourd',
  'cucumber',
  'pod',
  'cabbage',
  'cauliflower',
  'onion',
  'garlic',
  'root',
  'pumpkin',
  'corn',
  'potato',
  // herbs
  'basil',
  'mint',
  'coriander',
  'curryleaf',
  'grass',
  'aloe',
  // flowers
  'marigold',
  'rose',
  'hibiscus',
  'jasmine',
  'bougainvillea',
  'flower',
  'chrysanthemum',
  'sunflower',
  'lotus',
  // ornamental and fallbacks
  'moneyplant',
  'snakeplant',
  'palm',
  'cactus',
  'fruit',
  'veg',
  'herb',
  'pot',
  'vine',
] as const;
export type ArtKey = (typeof ART_KEYS)[number];

/** Catalogue ids whose art key differs from the id itself. */
const BY_CATALOG: Record<string, ArtKey> = {
  'sweet-lime': 'lemon',
  'star-fruit': 'starfruit',
  jamun: 'berries',
  mulberry: 'berries',
  'dragon-fruit': 'dragonfruit',
  'custard-apple': 'custardapple',
  'cherry-tomato': 'tomato',
  spinach: 'greens',
  fenugreek: 'greens',
  lettuce: 'greens',
  'bottle-gourd': 'gourd',
  'bitter-gourd': 'bittergourd',
  'ridge-gourd': 'gourd',
  beans: 'pod',
  peas: 'pod',
  'onion-greens': 'onion',
  ginger: 'root',
  turmeric: 'root',
  'sweet-potato': 'potato',
  tulsi: 'basil',
  'curry-leaf': 'curryleaf',
  lemongrass: 'grass',
  ajwain: 'mint',
  stevia: 'mint',
  periwinkle: 'flower',
  portulaca: 'flower',
  'money-plant': 'moneyplant',
  'snake-plant': 'snakeplant',
  'areca-palm': 'palm',
  adenium: 'flower',
  grapes: 'grapes',
};

/** Name keywords, English and common Hindi, checked in order. */
const BY_NAME: [RegExp, ArtKey][] = [
  [/pomegranate|anaar|anar\b/, 'pomegranate'],
  [/mango|\baam\b/, 'mango'],
  [/lemon|lime|nimbu|mosambi|citron|kaffir|calamansi|pomelo|grapefruit|chakotra/, 'lemon'],
  [/orange|santra|narangi|kinnow|mandarin|tangerine|kumquat|citrus/, 'orange'],
  [/guava|amrood|amrud/, 'guava'],
  [/papaya|papita/, 'papaya'],
  [/banana|plantain|\bkela/, 'banana'],
  [/\bfig\b|anjeer|anjir|gular/, 'fig'],
  [/sapodilla|chikoo|chiku|sapota/, 'chikoo'],
  [/star ?fruit|carambola|kamrakh/, 'starfruit'],
  [/grape|angoor/, 'grapes'],
  [/strawberr/, 'strawberry'],
  [/dragon ?fruit|pitaya/, 'dragonfruit'],
  [/custard apple|sitaphal|sharifa|soursop|cherimoya|bullock/, 'custardapple'],
  [/gooseberr|amla|aonla/, 'amla'],
  [/coconut|nariyal/, 'coconut'],
  [/jackfruit|kathal|breadfruit/, 'jackfruit'],
  [/pineapple|ananas/, 'pineapple'],
  [/watermelon|tarbooz|melon|kharbuja/, 'watermelon'],
  [/berr|jamun|shahtoot|falsa|phalsa|karonda|cherry(?! tomato)|plum|aloo bukhara/, 'berries'],
  [/apple|seb|pear|nashpati|peach|apricot|litchi|lychee|ber\b|jujube|avocado|persimmon|loquat|kiwi/, 'apple'],
  [/tomato|tamatar/, 'tomato'],
  [/capsicum|bell pepper|shimla/, 'capsicum'],
  [/chill?i|mirch|pepper|jalapeno|habanero/, 'chilli'],
  [/brinjal|eggplant|baingan|aubergine/, 'brinjal'],
  [/okra|bhindi|lady ?finger/, 'okra'],
  [/bitter ?gourd|karela/, 'bittergourd'],
  [/cucumber|kheera|khira|kakdi|gherkin/, 'cucumber'],
  [/pumpkin|kaddu|squash|zucchini|sitaphal kaddu/, 'pumpkin'],
  [/gourd|lauki|ghiya|turai|tori|tinda|parwal|kundru|ivy gourd|snake gourd|chichinda/, 'gourd'],
  [/bean|\bpea\b|peas|matar|sem\b|lobia|cowpea|gwar|cluster|moong|chana|chickpea|lentil|dal\b/, 'pod'],
  [/cauliflower|phool gobhi|broccoli/, 'cauliflower'],
  [/cabbage|patta gobhi|kale|bok choy|pak choi|brussels/, 'cabbage'],
  [/garlic|lahsun|lehsun/, 'garlic'],
  [/onion|pyaz|pyaaz|shallot|leek|chive/, 'onion'],
  [/radish|mooli|muli|turnip|shalgam|beet|chukandar/, 'radish'],
  [/carrot|gajar/, 'carrot'],
  [/sweet potato|shakarkand|potato|aloo|yam|arbi|taro|colocasia|suran/, 'potato'],
  [/ginger|adrak|turmeric|haldi|galangal/, 'root'],
  [/corn|maize|makka|bhutta/, 'corn'],
  [
    /spinach|palak|methi|fenugreek|lettuce|amaranth|chaulai|sarson|mustard|bathua|sorrel|chard|greens|saag|celery|parsley/,
    'greens',
  ],
  [/tulsi|basil|holy basil|sabja/, 'basil'],
  [/mint|pudina|oregano|thyme|sage|rosemary|ajwain|borage|stevia|marjoram/, 'mint'],
  [/coriander|dhania|cilantro|culantro|dill|soya|fennel|saunf/, 'coriander'],
  [/curry leaf|kadi patta|kadhi patta|curry patta|neem|moringa|drumstick|sahjan/, 'curryleaf'],
  [/lemon ?grass|vetiver|khus|citronella|wheatgrass|grass/, 'grass'],
  [/aloe|ghritkumari|gwarpatha/, 'aloe'],
  [/marigold|genda|calendula/, 'marigold'],
  [/\brose\b|gulab|desert rose/, 'rose'],
  [/hibiscus|gudhal|gurhal|jaswand|jaba/, 'hibiscus'],
  [
    /jasmine|mogra|chameli|juhi|motia|raat ki rani|night queen|parijat|gardenia|tuberose|rajnigandha/,
    'jasmine',
  ],
  [/bougainvill/, 'bougainvillea'],
  [/chrysanthemum|guldaudi|daisy|aster|dahlia|zinnia|gerbera|cosmos/, 'chrysanthemum'],
  [/sunflower|surajmukhi/, 'sunflower'],
  [/lotus|kamal|water ?lily/, 'lotus'],
  [/money ?plant|pothos|philodendron|syngonium|monstera|ivy/, 'moneyplant'],
  [/snake plant|sansevieria|dracaena|zz plant|mother.?in.?law/, 'snakeplant'],
  [/palm|areca|cycas|fern/, 'palm'],
  [/cactus|cacti|succulent|jade|echeveria|haworthia|euphorbia|agave/, 'cactus'],
];

const BY_KIND: Record<Kind, ArtKey> = {
  Fruit: 'fruit',
  Vegetable: 'veg',
  Herb: 'herb',
  Flower: 'flower',
  Ornamental: 'pot',
  Climber: 'vine',
};

const KEYS = new Set<string>(ART_KEYS);

/** Best illustration for a plant: its guide entry, then its names, then its kind. */
export function artFor(p: { catalogId?: string; name?: string; species?: string; kind?: Kind }): ArtKey {
  if (p.catalogId) {
    if (BY_CATALOG[p.catalogId]) return BY_CATALOG[p.catalogId];
    if (KEYS.has(p.catalogId)) return p.catalogId as ArtKey;
  }
  for (const text of [p.species, p.name]) {
    const t = (text || '').toLowerCase();
    if (!t) continue;
    for (const [re, key] of BY_NAME) if (re.test(t)) return key;
  }
  return p.kind ? BY_KIND[p.kind] : 'pot';
}

/** Soft background tint per family of art, so a list reads at a glance. */
export function artTone(key: ArtKey): 'fruit' | 'veg' | 'herb' | 'flower' | 'leaf' {
  const i = ART_KEYS.indexOf(key);
  if (key === 'fruit') return 'fruit';
  if (key === 'veg') return 'veg';
  if (key === 'herb') return 'herb';
  if (key === 'flower') return 'flower';
  if (i <= ART_KEYS.indexOf('watermelon')) return 'fruit';
  if (i <= ART_KEYS.indexOf('potato')) return 'veg';
  if (i <= ART_KEYS.indexOf('aloe')) return 'herb';
  if (i <= ART_KEYS.indexOf('lotus')) return 'flower';
  return 'leaf';
}
