import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advise, parseForecast, forecastUrl } from '../src/weather.ts';
import { empty } from '../src/model.ts';

const day = (o = {}) => ({
  date: '2026-12-13',
  tMax: 28,
  tMin: 16,
  rainMm: 0,
  rainChance: 0,
  windKmh: 8,
  uv: 6,
  humidity: 50,
  code: 1,
  ...o,
});
const fc = (days) => ({ current: { temp: 25, humidity: 50, windKmh: 5, code: 1 }, days, fetchedAt: '' });
const ids = (a) => a.map((x) => x.id);
const garden = {
  ...empty,
  zones: [{ id: 'z', name: 'Roof', width: 2, length: 2 }],
  plants: [{ id: 'p', name: 'Chilli', species: 'Chilli', zoneId: 'z', stage: 'Seedling' }],
  careRules: [{ id: 'r', plantId: 'p', activity: 'Water', intervalDays: 1, startOn: '2026-12-01' }],
};

test('calm weather gives a single positive note', () =>
  assert.deepEqual(ids(advise(fc([day()]), empty, '2026-12-13')), ['calm']));
test('rain tomorrow holds watering and sprays and counts due reminders', () => {
  const a = advise(
    fc([day(), day({ date: '2026-12-14', rainMm: 12, rainChance: 90 })]),
    garden,
    '2026-12-13',
  );
  assert.deepEqual(ids(a), ['rain-water', 'rain-spray']);
  assert.match(a[0].detail, /1 watering reminder/);
});
test('heatwave is an alert, not just hot', () => {
  assert.deepEqual(ids(advise(fc([day({ tMax: 41 })]), empty, '2026-12-13')), ['heat']);
  assert.deepEqual(ids(advise(fc([day({ tMax: 35 })]), empty, '2026-12-13')), ['hot']);
});
test('wind, cold, humidity and UV are flagged', () => {
  const a = ids(advise(fc([day({ windKmh: 30, tMin: 6, humidity: 88, uv: 11 })]), garden, '2026-12-13'));
  for (const k of ['wind', 'cold', 'fungus', 'uv']) assert.ok(a.includes(k), k);
});
test('parses the Open-Meteo response shape', () => {
  const f = parseForecast({
    current: { temperature_2m: 30, relative_humidity_2m: 40, wind_speed_10m: 10, weather_code: 0 },
    daily: {
      time: ['2026-12-13'],
      temperature_2m_max: [31],
      temperature_2m_min: [18],
      precipitation_sum: [null],
      precipitation_probability_max: [5],
      wind_speed_10m_max: [12],
      uv_index_max: [7],
      weather_code: [1],
    },
  });
  assert.equal(f.days[0].rainMm, 0);
  assert.equal(f.days[0].humidity, undefined);
  assert.match(forecastUrl(28.61, 77.2), /latitude=28.6100&longitude=77.2000/);
});
