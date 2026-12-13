import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  suggestPlants,
  similarInGarden,
  scoreName,
  searchOnline,
  withoutDuplicates,
} from '../src/suggest.ts';
import { PLANT_NAMES } from '../src/data/plant-names.ts';
import { CATALOG } from '../src/data/catalog.ts';

const first = (q, g) => {
  const s = suggestPlants(q, g)[0];
  return s && (s.source === 'catalog' ? s.plant.id : s.plant.name);
};

test('matches English names by prefix', () => assert.equal(first('pome'), 'pomegranate'));
test('matches Hindi names', () => {
  assert.equal(first('bhindi'), 'okra');
  assert.equal(first('tulsi'), 'tulsi');
  assert.equal(first('anaar'), 'pomegranate');
});
test('matches scientific names', () => assert.equal(first('Punica'), 'pomegranate'));
test('tolerates typos', () => {
  assert.equal(first('pomegranite'), 'pomegranate');
  assert.equal(first('tamater'), 'tomato');
});
test('includes similar plants from the garden', () => {
  const garden = [
    {
      id: '1',
      name: 'Balcony anaar',
      species: 'Pomegranate',
      zoneId: 'z',
      stage: 'Fruiting',
      catalogId: 'pomegranate',
    },
  ];
  const results = suggestPlants('anaar', garden);
  assert.ok(results.some((r) => r.source === 'garden'));
  assert.equal(similarInGarden(garden, 'pomegranate').length, 1);
  assert.equal(similarInGarden(garden, undefined, 'pomegranate').length, 1);
});
test('ignores single letters and gibberish', () => {
  assert.equal(suggestPlants('a').length, 0);
  assert.equal(suggestPlants('zzqx').length, 0);
});
test('exact beats prefix beats substring', () => {
  assert.ok(scoreName('mint', 'Mint') > scoreName('mint', 'Minty'));
  assert.ok(scoreName('lime', 'Lime tree') > scoreName('lime', 'Sweet lime'));
});
test('catalogue entries are complete and unique', () => {
  assert.equal(new Set(CATALOG.map((c) => c.id)).size, CATALOG.length);
  for (const c of CATALOG)
    assert.ok(c.name && c.scientific && c.waterDays > 0 && c.feedDays >= 0 && c.guide, c.id);
});

const names = (q) => suggestPlants(q).map((s) => (s.source === 'online' ? s.name : s.plant.name));

test('a partial word suggests every plant with that word in its name', () => {
  const r = names('appl');
  assert.equal(r[0], 'Apple');
  for (const n of ['Wood apple', 'Custard apple', 'Water apple', 'Rose apple', 'Pineapple'])
    assert.ok(r.includes(n), `${n} missing from ${r.join(', ')}`);
});
test('covers plants outside the care guide, by English, Hindi and botanical names', () => {
  assert.equal(names('kathal')[0], 'Jackfruit');
  assert.equal(names('aparajita')[0], 'Blue pea');
  assert.equal(names('Aegle')[0], 'Wood apple');
  assert.equal(names('bel')[0], 'Wood apple');
  assert.ok(names('gourd').length >= 8);
  assert.ok(names('jasm').includes('Star jasmine'));
});
test('words can be typed in any order', () => assert.equal(names('apple wood')[0], 'Wood apple'));
test('each plant is suggested once, preferring the one with a care guide', () => {
  const r = suggestPlants('mulberry');
  assert.equal(r.filter((s) => s.plant.scientific === 'Morus alba').length, 1);
  assert.equal(r[0].source, 'catalog');
});
test('typo guesses are hidden when real matches exist', () => {
  assert.deepEqual(names('pome'), ['Pomegranate', 'Pomelo']);
  assert.equal(names('aple')[0], 'Apple');
});
test('plant directory rows are well formed and unique', () => {
  assert.ok(PLANT_NAMES.length > 300);
  const seen = new Set();
  for (const p of PLANT_NAMES) {
    assert.ok(p.name && p.scientific && p.kind, p.name);
    assert.ok(!seen.has(p.name.toLowerCase()), `duplicate ${p.name}`);
    seen.add(p.name.toLowerCase());
  }
});

test('online lookup reads iNaturalist common names and drops repeats of local results', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /api\.inaturalist\.org\/v1\/taxa\/autocomplete\?q=appl&taxon_id=47126/);
    return new Response(
      JSON.stringify({
        results: [
          {
            id: 1,
            name: 'Malus domestica',
            rank: 'species',
            preferred_common_name: 'apple',
            matched_term: 'apple',
          },
          { id: 2, name: 'Malus', rank: 'genus', preferred_common_name: 'apples', matched_term: 'apples' },
          {
            id: 3,
            name: 'Syzygium jambos',
            rank: 'species',
            preferred_common_name: 'Malabar plum',
            matched_term: 'rose apple',
          },
          { id: 4, name: 'Rosaceae', rank: 'family', preferred_common_name: 'rose family' },
          {
            id: 5,
            name: 'Annona glabra',
            rank: 'species',
            preferred_common_name: 'pond apple',
            matched_term: 'pond apple',
          },
        ],
      }),
    );
  };
  try {
    const online = await searchOnline('appl');
    // Ranked by how well the matched name fits the query; families are left out.
    assert.deepEqual(
      online.map((s) => s.name),
      ['Apple', 'Apples', 'Malabar plum', 'Pond apple'],
    );
    assert.ok(!online.some((s) => s.scientific === 'Rosaceae'));
    assert.equal(
      online.find((s) => s.scientific === 'Syzygium jambos').detail,
      'Syzygium jambos · Rose apple',
    );
    const fresh = withoutDuplicates(online, suggestPlants('appl')).map((s) => s.scientific);
    assert.deepEqual(fresh.sort(), ['Annona glabra', 'Malus']);
  } finally {
    globalThis.fetch = realFetch;
  }
});
test('online lookup falls back to GBIF when iNaturalist fails', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) =>
    String(url).includes('inaturalist')
      ? new Response('down', { status: 503 })
      : new Response(
          JSON.stringify([{ key: 9, canonicalName: 'Malus sieversii', rank: 'SPECIES', family: 'Rosaceae' }]),
        );
  try {
    const online = await searchOnline('malus');
    assert.equal(online[0].scientific, 'Malus sieversii');
    assert.equal(online[0].detail, 'Rosaceae');
  } finally {
    globalThis.fetch = realFetch;
  }
});
