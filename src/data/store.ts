// Persistence. LocalStore keeps everything in this browser; CloudStore syncs to the
// Vaatika Worker (Cloudflare D1) and keeps a local copy so it works offline.
import { empty, today, uid, upgradeGarden, type Garden, type GardenSettings, type Photo } from '../model.ts';
import { TABLES, diff, fromRows, isEmpty, toRows, type Rows } from './rows.ts';
import { blobToDataUrl, compressImage } from './image.ts';
import { api, chunkChanges, isNetworkError, photoUrl } from './api.ts';

export interface GardenStore {
  readonly mode: 'local' | 'cloud';
  /** Cloud only: true while changes are saved on this device but not yet on the server. */
  readonly offline?: boolean;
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
  return upgradeGarden(v as unknown as Garden);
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

const emptyRows = () => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Rows;
const CACHE_KEY = 'vaatika.cloud';

/** Thrown when a change could not reach the server; it is kept on this device and retried. */
export class OfflineError extends Error {
  constructor() {
    super('You are offline. Changes are kept on this device and will sync when you reconnect.');
  }
}

type Cache = {
  gardenId: string;
  /** What the server is known to hold. */
  synced: Rows;
  /** What this device holds, including changes not yet synced. */
  garden: Garden;
  settings: GardenSettings;
  settingsPending?: boolean;
};

const dataUrlToBlob = (url: string) => {
  const [meta, data] = url.split(',');
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: meta.slice(5).split(';')[0] || 'image/jpeg' });
};

export class CloudStore implements GardenStore {
  readonly mode = 'cloud' as const;
  offline = false;
  private cache: Cache | null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private storage: Storage = localStorage) {
    try {
      this.cache = JSON.parse(storage.getItem(CACHE_KEY) || 'null');
      // A copy saved by an older version may still hold archived plants.
      if (this.cache) this.cache.garden = upgradeGarden(this.cache.garden);
    } catch {
      this.cache = null;
    }
  }

  private write(cache: Cache) {
    this.cache = cache;
    try {
      this.storage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // Out of space: the server copy is still authoritative, so carry on without a local copy.
    }
  }

  /** Push changes made on this device that the server has not seen yet. */
  private async flush() {
    const c = this.cache;
    if (!c) return;
    // Photos added in local mode or offline (data URLs) are uploaded to the server before their
    // rows sync. The photo objects are updated in place so the app's state picks up the path.
    for (const p of c.garden.plants)
      for (const ph of p.photos || [])
        if (!ph.path && ph.url.startsWith('data:')) {
          const { path } = await api.uploadPhoto(dataUrlToBlob(ph.url));
          Object.assign(ph, { id: ph.id || uid(), path, url: photoUrl(path) });
        }
    const target = toRows(c.garden, c.gardenId);
    const changes = diff(c.synced, target);
    if (!isEmpty(changes)) for (const piece of chunkChanges(changes)) await api.sync(piece);
    if (c.settingsPending) await api.saveGarden(c.settings);
    this.write({ ...c, synced: target, settingsPending: false });
  }

  private async run<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.queue.then(fn);
    this.queue = p.then(
      () => undefined,
      () => undefined,
    );
    try {
      const result = await p;
      this.offline = false;
      return result;
    } catch (e) {
      if (isNetworkError(e)) {
        this.offline = true;
        throw new OfflineError();
      }
      throw e;
    }
  }

  async load() {
    try {
      return await this.run(async () => {
        await this.flush();
        const { garden: row, rows } = await api.garden();
        const raw = fromRows(rows);
        // Upgrades (e.g. grouping old mixed-feed logs) sync back with the next change.
        const garden = upgradeGarden(raw);
        for (const p of garden.plants) for (const ph of p.photos || []) ph.url = photoUrl(ph.path!);
        const settings: GardenSettings = {
          name: row.name,
          placeName: row.place_name ?? undefined,
          latitude: row.latitude ?? undefined,
          longitude: row.longitude ?? undefined,
          units: row.units === 'imperial' ? 'imperial' : 'metric',
        };
        this.write({ gardenId: row.id, synced: toRows(raw, row.id), garden, settings });
        return { garden: structuredClone(garden), settings };
      });
    } catch (e) {
      // Offline with a copy from an earlier visit: open that, sync later.
      if (e instanceof OfflineError && this.cache)
        return { garden: structuredClone(this.cache.garden), settings: this.cache.settings };
      throw e;
    }
  }

  /** Saves are serialised; each one sends only what changed since the last successful sync. */
  save(next: Garden) {
    if (!this.cache) return Promise.reject(new Error('Garden not loaded'));
    this.write({ ...this.cache, garden: next });
    return this.run(() => this.flush());
  }

  saveSettings(settings: GardenSettings) {
    if (!this.cache) return Promise.reject(new Error('Garden not loaded'));
    this.write({ ...this.cache, settings, settingsPending: true });
    return this.run(() => this.flush());
  }

  async addPhoto(file: File): Promise<Photo> {
    const blob = await compressImage(file);
    if (this.offline || !navigator.onLine) {
      // Keep it inline for now; flush() uploads it once the connection is back.
      return { id: uid(), date: today(), url: await blobToDataUrl(blob) };
    }
    const { path } = await this.run(() => api.uploadPhoto(blob));
    return { id: uid(), date: today(), path, url: photoUrl(path) };
  }

  /** Push anything still pending. */
  sync() {
    return this.run(() => this.flush());
  }

  /** Forget the local copy, e.g. on sign-out on a shared device. */
  clear() {
    this.storage.removeItem(CACHE_KEY);
    this.cache = null;
  }
}
