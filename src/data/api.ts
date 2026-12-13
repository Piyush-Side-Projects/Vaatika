// Thin client for the Vaatika Worker API (/api/*). Same origin, cookie session.
import type { ChangeSet, Rows } from './rows.ts';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** True when the request never reached the server (offline, DNS, dev server without the Worker). */
export const isNetworkError = (e: unknown) => e instanceof TypeError;

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: {
      'X-Vaatika': '1',
      ...(init.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  const type = res.headers.get('Content-Type') || '';
  const body = type.includes('application/json') ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, body?.error || `Server error ${res.status}`);
  return body as T;
}

export type GardenRow = {
  id: string;
  name: string;
  place_name: string | null;
  latitude: number | null;
  longitude: number | null;
  units?: string;
};

export const api = {
  /** Null when there is no API at all (e.g. `vite dev`), so the app runs in local mode. */
  async session(): Promise<{ enabled: boolean; signedIn: boolean } | null> {
    try {
      const res = await fetch('/api/session', { credentials: 'same-origin' });
      if (!res.ok || !(res.headers.get('Content-Type') || '').includes('application/json')) return null;
      return await res.json();
    } catch {
      return null;
    }
  },
  login: (password: string) => call('/api/login', { method: 'POST', body: JSON.stringify({ password }) }),
  logout: () => call('/api/logout', { method: 'POST' }),
  garden: () => call<{ garden: GardenRow; rows: Rows }>('/api/garden'),
  saveGarden: (s: {
    name: string;
    placeName?: string;
    latitude?: number;
    longitude?: number;
    units?: string;
  }) => call('/api/garden', { method: 'PUT', body: JSON.stringify(s) }),
  sync: (changes: ChangeSet) => call('/api/sync', { method: 'POST', body: JSON.stringify(changes) }),
  uploadPhoto: (blob: Blob) =>
    call<{ path: string }>('/api/photos', {
      method: 'POST',
      body: blob,
      headers: { 'Content-Type': blob.type },
    }),
};

export const photoUrl = (path: string) => `/api/photos/${path}`;

const LIMIT = 512 * 1024;
/**
 * Split a large change set into requests that stay well under D1's per-value size
 * limit: deletes first, then upserts in table order. Each piece is idempotent, so a
 * retry after a partial failure simply resends what is still different.
 */
export function chunkChanges(changes: ChangeSet, limit = LIMIT): ChangeSet[] {
  if (JSON.stringify(changes).length <= limit) return [changes];
  const out: ChangeSet[] = [];
  if (Object.keys(changes.delete).length) out.push({ upsert: {}, delete: changes.delete });
  for (const [table, rows] of Object.entries(changes.upsert)) {
    let batch: typeof rows = [];
    let size = 0;
    for (const row of rows!) {
      const s = JSON.stringify(row).length + 1;
      if (batch.length && size + s > limit) {
        out.push({ upsert: { [table]: batch }, delete: {} });
        batch = [];
        size = 0;
      }
      batch.push(row);
      size += s;
    }
    if (batch.length) out.push({ upsert: { [table]: batch }, delete: {} });
  }
  return out;
}
