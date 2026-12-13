// Weather forecast (Open-Meteo, free, no key) and rule-based care advice for pot gardens.
import type { Garden } from './model.ts';
import { tasks } from './care-engine.ts';

export type Day = {
  date: string;
  tMax: number;
  tMin: number;
  rainMm: number;
  rainChance: number;
  windKmh: number;
  uv: number;
  humidity?: number;
  et0?: number;
  code: number;
};
export type Forecast = {
  current: { temp: number; humidity: number; windKmh: number; code: number };
  days: Day[];
  fetchedAt: string;
};
export type Advice = {
  id: string;
  tone: 'alert' | 'caution' | 'good';
  title: string;
  detail: string;
  activity?: 'Water' | 'Spray' | 'Fertilize' | 'Prune' | 'Repot';
};
export type Place = { name: string; latitude: number; longitude: number; region?: string };

const DAILY = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_sum',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'uv_index_max',
  'relative_humidity_2m_mean',
  'et0_fao_evapotranspiration',
];

export function forecastUrl(lat: number, lon: number) {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
    daily: DAILY.join(','),
    timezone: 'auto',
    forecast_days: '4',
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

type ApiResponse = {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily: Record<string, (number | null)[]> & { time: string[] };
};

export function parseForecast(json: ApiResponse, now = new Date()): Forecast {
  const d = json.daily;
  const at = (k: string, i: number) => d[k]?.[i] ?? undefined;
  return {
    current: {
      temp: json.current.temperature_2m,
      humidity: json.current.relative_humidity_2m,
      windKmh: json.current.wind_speed_10m,
      code: json.current.weather_code,
    },
    days: d.time.map((date, i) => ({
      date,
      code: at('weather_code', i) ?? 0,
      tMax: at('temperature_2m_max', i) ?? NaN,
      tMin: at('temperature_2m_min', i) ?? NaN,
      rainMm: at('precipitation_sum', i) ?? 0,
      rainChance: at('precipitation_probability_max', i) ?? 0,
      windKmh: at('wind_speed_10m_max', i) ?? 0,
      uv: at('uv_index_max', i) ?? 0,
      humidity: at('relative_humidity_2m_mean', i),
      et0: at('et0_fao_evapotranspiration', i),
    })),
    fetchedAt: now.toISOString(),
  };
}

const CACHE_KEY = 'vaatika.weather';
const CACHE_MS = 60 * 60 * 1000;

export async function fetchForecast(lat: number, lon: number, signal?: AbortSignal): Promise<Forecast> {
  const key = `${CACHE_KEY}:${lat.toFixed(2)},${lon.toFixed(2)}`;
  try {
    const cached = JSON.parse(localStorage.getItem(key) || 'null') as Forecast | null;
    if (cached && Date.now() - Date.parse(cached.fetchedAt) < CACHE_MS) return cached;
  } catch {
    /* ignore broken cache */
  }
  const res = await fetch(forecastUrl(lat, lon), { signal });
  if (!res.ok) throw new Error(`Weather service returned ${res.status}`);
  const forecast = parseForecast(await res.json());
  try {
    localStorage.setItem(key, JSON.stringify(forecast));
  } catch {
    /* storage full: skip caching */
  }
  return forecast;
}

export async function searchPlaces(name: string, signal?: AbortSignal): Promise<Place[]> {
  const q = new URLSearchParams({ name, count: '6', language: 'en', format: 'json' });
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`, { signal });
  if (!res.ok) throw new Error(`Place search returned ${res.status}`);
  const json = (await res.json()) as {
    results?: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }[];
  };
  return (json.results || []).map((r) => ({
    name: r.name,
    latitude: r.latitude,
    longitude: r.longitude,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
  }));
}

/** WMO weather code to a short label. */
export function describe(code: number) {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Showers';
  return 'Thunderstorm';
}

const wet = (d?: Day) => !!d && (d.rainMm >= 5 || (d.rainChance >= 70 && d.rainMm >= 2));

/**
 * Turn a forecast into care advice for container plants on a rooftop.
 * Thresholds are deliberately conservative and phrased as checks, not orders.
 */
export function advise(f: Forecast, g: Garden, date: string): Advice[] {
  const out: Advice[] = [];
  const [today, tomorrow] = [
    f.days.find((d) => d.date === date) || f.days[0],
    f.days.find((d) => d.date > date),
  ];
  if (!today) return out;
  const plants = g.plants.filter((p) => !p.diedOn);
  const due = tasks(g, date, 1).filter((t) => t.status !== 'upcoming' || t.due <= date);
  const waterDue = due.filter((t) => t.activity === 'Water').length;
  const sprayDue = due.filter((t) => t.activity === 'Spray').length;

  if (wet(today) || wet(tomorrow)) {
    const when = wet(today) ? 'today' : 'tomorrow';
    const d = wet(today) ? today : tomorrow!;
    out.push({
      id: 'rain-water',
      tone: 'caution',
      activity: 'Water',
      title: `Rain expected ${when}: hold off on watering`,
      detail: `${d.rainMm.toFixed(1)} mm forecast (${d.rainChance}% chance). Check the top 2–3 cm (about an inch) of soil before watering${waterDue ? `; ${waterDue} watering reminder${waterDue > 1 ? 's' : ''} can likely be skipped` : ''}. Make sure drainage holes are clear.`,
    });
    out.push({
      id: 'rain-spray',
      tone: 'caution',
      activity: 'Spray',
      title: 'Postpone sprays and foliar feeds',
      detail: `Rain within a day washes neem oil and other sprays off leaves${sprayDue ? `; ${sprayDue} spray reminder${sprayDue > 1 ? 's are' : ' is'} due` : ''}.`,
    });
  }
  if (today.tMax >= 38) {
    out.push({
      id: 'heat',
      tone: 'alert',
      activity: 'Water',
      title: `Heatwave: ${Math.round(today.tMax)}°C`,
      detail:
        'Water deeply early morning, and check small pots again in the evening. Move seedlings under shade net, mulch pot surfaces, and avoid fertilizing or repotting until it cools.',
    });
  } else if (today.tMax >= 34 && !wet(today)) {
    out.push({
      id: 'hot',
      tone: 'caution',
      activity: 'Water',
      title: `Hot day: ${Math.round(today.tMax)}°C`,
      detail: `Rooftop pots dry fast${today.et0 ? ` (about ${today.et0.toFixed(1)} mm evaporation)` : ''}. Check moisture in the morning; water before 9 am or after 5 pm.`,
    });
  }
  if (today.tMin <= 8) {
    out.push({
      id: 'cold',
      tone: 'caution',
      title: `Cold night: ${Math.round(today.tMin)}°C`,
      detail:
        'Move tender plants (papaya, basil, chilli seedlings) near a wall or cover them overnight. Water less often; cold soil stays wet longer.',
    });
  }
  if (today.windKmh >= 25) {
    out.push({
      id: 'wind',
      tone: 'caution',
      activity: 'Spray',
      title: `Windy: up to ${Math.round(today.windKmh)} km/h`,
      detail:
        'Avoid spraying (drift and uneven cover). Stake tall plants and move light pots away from the parapet edge.',
    });
  }
  const humidity = today.humidity ?? f.current.humidity;
  if (humidity >= 80 && today.tMax >= 20 && today.tMax <= 34) {
    out.push({
      id: 'fungus',
      tone: 'caution',
      title: 'Humid and warm: fungal risk',
      detail: `Humidity around ${Math.round(humidity)}%. Look under leaves for spots or powdery mildew, water the soil rather than leaves, and give crowded pots more space.`,
    });
  }
  if (today.uv >= 10 && plants.some((p) => p.stage === 'Seedling')) {
    out.push({
      id: 'uv',
      tone: 'caution',
      title: `Very strong sun (UV ${Math.round(today.uv)})`,
      detail: 'Seedlings may scorch; give them afternoon shade.',
    });
  }
  if (!out.length) {
    out.push({
      id: 'calm',
      tone: 'good',
      title: 'Good gardening weather',
      detail: `${describe(today.code)}, ${Math.round(today.tMin)}–${Math.round(today.tMax)}°C. A good day for routine care${waterDue ? ` and the ${waterDue} watering reminder${waterDue > 1 ? 's' : ''} due` : ''}.`,
    });
  }
  return out;
}
