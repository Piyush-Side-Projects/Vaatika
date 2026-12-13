// Persistence. LocalStore keeps everything in this browser; CloudStore syncs to
// Supabase through one transactional RPC per save.
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { empty, today, uid, type Garden, type GardenSettings, type Photo } from '../model.ts';
import { TABLES, diff, fromRows, isEmpty, toRows, type Rows } from './rows.ts';
import { blobToDataUrl, compressImage } from './image.ts';

export interface GardenStore {
  readonly mode: 'local' | 'cloud';
  load(): Promise<{ garden: Garden; settings: GardenSettings }>;
  save(next: Garden): Promise<void>;
  saveSettings(settings: GardenSettings): Promise<void>;
  addPhoto(file: File): Promise<Photo>;
}

const DEFAULT_SETTINGS: GardenSettings = { name: 'My rooftop garden' };
const LOCAL_KEY = 'vaatika';
const SETTINGS_KEY = 'vaatika.settings';

/** Validate the shape of stored or imported data before trusting it. */
export function parseGarden(value: unknown): Garden {
  const v = value as Record<string, unknown>;
  if (!v || typeof v !== 'object') throw new Error('Not a Vaatika backup');
  for (const key of Object.keys(empty))
    if (!Array.isArray(v[key])) throw new Error(`Invalid garden data: ${key}`);
  for (const key of ['stock', 'careRules', 'careSkips', 'observations', 'sowings'])
    if (v[key] !== undefined && !Array.isArray(v[key])) throw new Error(`Invalid garden data: ${key}`);
  return v as unknown as Garden;
}

export class LocalStore implements GardenStore {
  readonly mode = 'local' as const;
  constructor(private storage: Storage = localStorage) {}
  async load() {
    const raw = this.storage.getItem(LOCAL_KEY);
    const garden = raw ? parseGarden(JSON.parse(raw)) : structuredClone(empty);
    const legacyName = this.storage.getItem('vaatika.gardenName');
    const settings = {
      ...DEFAULT_SETTINGS,
      ...(legacyName ? { name: legacyName } : {}),
      ...JSON.parse(this.storage.getItem(SETTINGS_KEY) || '{}'),
    };
    return { garden, settings };
  }
  async save(next: Garden) {
    try {
      this.storage.setItem(LOCAL_KEY, JSON.stringify(next));
    } catch {
      throw new Error(
        'This browser is out of storage space. Connect cloud sync or export a backup and remove old photos.',
      );
    }
  }
  async saveSettings(settings: GardenSettings) {
    this.storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }
  async addPhoto(file: File): Promise<Photo> {
    const blob = await compressImage(file, 900, 0.75);
    return { id: uid(), date: today(), url: await blobToDataUrl(blob) };
  }
}

const PAGE = 1000;
const emptyRows = () => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Rows;

export class CloudStore implements GardenStore {
  readonly mode = 'cloud' as const;
  private synced: Rows = emptyRows();
  private queue: Promise<void> = Promise.resolve();
  private constructor(
    private sb: SupabaseClient,
    readonly gardenId: string,
    private settings: GardenSettings,
  ) {}

  /** Open the user's first garden, creating one on first sign-in. */
  static async open(sb: SupabaseClient, user: User): Promise<CloudStore> {
    const { data, error } = await sb
      .from('gardens')
      .select('id,name,place_name,latitude,longitude')
      .order('created_at')
      .limit(1);
    if (error) throw error;
    let row = data?.[0];
    if (!row) {
      const id = uid();
      // No RETURNING: the read policy is evaluated before the row is visible.
      const created = await sb.from('gardens').insert({ id, name: DEFAULT_SETTINGS.name, owner_id: user.id });
      if (created.error) throw created.error;
      row = { id, name: DEFAULT_SETTINGS.name, place_name: null, latitude: null, longitude: null };
    }
    return new CloudStore(sb, row.id, {
      name: row.name,
      placeName: row.place_name ?? undefined,
      latitude: row.latitude ?? undefined,
      longitude: row.longitude ?? undefined,
    });
  }

  private async fetchAll(table: string) {
    const rows: Record<string, never>[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.sb
        .from(table)
        .select('*')
        .eq('garden_id', this.gardenId)
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...(data as Record<string, never>[]));
      if (!data || data.length < PAGE) return rows;
    }
  }

  async load() {
    const entries = await Promise.all(TABLES.map(async (t) => [t, await this.fetchAll(t)] as const));
    const garden = fromRows(Object.fromEntries(entries) as unknown as Rows);
    this.synced = toRows(garden, this.gardenId);
    const paths = garden.plants.flatMap((p) => (p.photos || []).map((ph) => ph.path!)).filter(Boolean);
    if (paths.length) {
      const { data } = await this.sb.storage.from('plant-photos').createSignedUrls(paths, 60 * 60 * 12);
      const urls = new Map((data || []).map((d) => [d.path, d.signedUrl]));
      for (const p of garden.plants) for (const ph of p.photos || []) ph.url = urls.get(ph.path!) || '';
    }
    return { garden, settings: this.settings };
  }

  /** Saves are serialised; each one sends only what changed since the last successful sync. */
  save(next: Garden) {
    const run = this.queue.then(async () => {
      const target = toRows(next, this.gardenId);
      const changes = diff(this.synced, target);
      if (isEmpty(changes)) return;
      const { error } = await this.sb.rpc('apply_garden_changes', { g: this.gardenId, changes });
      if (error) throw new Error(error.message);
      this.synced = target;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async saveSettings(s: GardenSettings) {
    const { error } = await this.sb
      .from('gardens')
      .update({
        name: s.name,
        place_name: s.placeName ?? null,
        latitude: s.latitude ?? null,
        longitude: s.longitude ?? null,
      })
      .eq('id', this.gardenId);
    if (error) throw new Error(error.message);
    this.settings = s;
  }

  async addPhoto(file: File): Promise<Photo> {
    const blob = await compressImage(file);
    const id = uid();
    const path = `${this.gardenId}/${id}.jpg`;
    const { error } = await this.sb.storage
      .from('plant-photos')
      .upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw new Error(error.message);
    return { id, date: today(), path, url: URL.createObjectURL(blob) };
  }
}
