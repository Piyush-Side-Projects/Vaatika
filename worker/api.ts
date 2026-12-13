// The Vaatika API, served by the same Worker as the static app under /api/*.
//
//   GET  /api/session         { enabled, signedIn }      (no auth)
//   POST /api/login           { password } -> session cookie
//   POST /api/logout
//   GET  /api/garden          { garden, rows }           the whole ledger as table rows
//   PUT  /api/garden          { name, placeName, latitude, longitude, units }
//   POST /api/sync            { upsert, delete }         one D1 transaction
//   POST /api/photos          image bytes -> { path }    stored in D1 (photo_files)
//   GET  /api/photos/<path>   the image
import { TABLES, type ChangeSet, type Row, type Table } from '../src/data/rows.ts';
import { COLUMNS } from './columns.ts';
import { checkPassword, clearSession, createSession, isSignedIn } from './auth.ts';
import { migrate } from './migrate.ts';
import type { D1Database, D1PreparedStatement, Env, Migration } from './types.ts';

export const MAX_BODY = 4 * 1024 * 1024;
/** Matches the photo_files check constraint; D1 rows are capped at 2 MB. */
export const MAX_PHOTO = 1_500_000;
const ORPHAN_MS = 24 * 60 * 60 * 1000;
const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const PHOTO_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const DEFAULT_NAME = 'My rooftop garden';

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });

let ready: Promise<unknown> | null = null;
/** Migrate once per isolate; a failed attempt is retried on the next request. */
function ensureMigrated(db: D1Database, migrations: Migration[]) {
  ready ??= migrate(db, migrations).catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}
export const resetMigrationState = () => (ready = null);

async function readJson(request: Request) {
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > MAX_BODY) throw new HttpError(413, 'Request too large');
  const text = await request.text();
  if (text.length > MAX_BODY) throw new HttpError(413, 'Request too large');
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}

async function gardenRow(db: D1Database) {
  const row = await db
    .prepare(
      'SELECT id, name, place_name, latitude, longitude, units FROM gardens ORDER BY created_at LIMIT 1',
    )
    .first<{
      id: string;
      name: string;
      place_name: string | null;
      latitude: number | null;
      longitude: number | null;
      units: string;
    }>();
  if (row) return row;
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO gardens (id, name) VALUES (?1, ?2)').bind(id, DEFAULT_NAME).run();
  return { id, name: DEFAULT_NAME, place_name: null, latitude: null, longitude: null, units: 'metric' };
}

const isValue = (v: unknown) =>
  v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));

/** Validate a change set and turn it into D1 statements: deletes (children first), then upserts (parents first). */
export function syncStatements(db: D1Database, gardenId: string, changes: ChangeSet): D1PreparedStatement[] {
  if (!changes || typeof changes !== 'object') throw new HttpError(400, 'Invalid change set');
  const upsert = (changes.upsert ?? {}) as Record<string, unknown>;
  const del = (changes.delete ?? {}) as Record<string, unknown>;
  for (const t of [...Object.keys(upsert), ...Object.keys(del)])
    if (!TABLES.includes(t as Table)) throw new HttpError(400, `Unknown table ${t}`);

  const out: D1PreparedStatement[] = [db.prepare('PRAGMA defer_foreign_keys = ON')];
  for (const t of [...TABLES].reverse()) {
    const ids = del[t];
    if (ids === undefined) continue;
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string'))
      throw new HttpError(400, `Invalid delete list for ${t}`);
    if (!ids.length) continue;
    if (t === 'care_skips') throw new HttpError(400, 'Skips are removed with their rule');
    if (t === 'plants')
      // Keep purchases of a deleted plant, but unlink them so the delete does not break the reference.
      out.push(
        db
          .prepare(
            'UPDATE purchases SET plant_id = NULL WHERE garden_id = ?1 AND plant_id IN (SELECT value FROM json_each(?2))',
          )
          .bind(gardenId, JSON.stringify(ids)),
      );
    out.push(
      db
        .prepare(`DELETE FROM ${t} WHERE garden_id = ?1 AND id IN (SELECT value FROM json_each(?2))`)
        .bind(gardenId, JSON.stringify(ids)),
    );
  }
  for (const t of TABLES) {
    const rows = upsert[t];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new HttpError(400, `Invalid rows for ${t}`);
    if (!rows.length) continue;
    const allowed = new Set(COLUMNS[t]);
    const cols = new Set<string>();
    for (const r of rows as Row[]) {
      if (!r || typeof r !== 'object' || Array.isArray(r)) throw new HttpError(400, `Invalid row in ${t}`);
      if (r.garden_id !== gardenId) throw new HttpError(403, 'Row belongs to another garden');
      for (const [k, v] of Object.entries(r)) {
        if (!allowed.has(k)) throw new HttpError(400, `Unknown column ${t}.${k}`);
        if (!isValue(v)) throw new HttpError(400, `Invalid value for ${t}.${k}`);
        cols.add(k);
      }
    }
    const list = [...cols].sort();
    const pick = list.map((c) => `json_extract(value, '$.${c}')`).join(', ');
    const insert = `INSERT INTO ${t} (${list.join(', ')}) SELECT ${pick} FROM json_each(?1) WHERE true`;
    const sql =
      t === 'care_skips'
        ? `${insert} ON CONFLICT (rule_id, due_on) DO NOTHING`
        : `${insert} ON CONFLICT (id) DO UPDATE SET ${list
            .filter((c) => c !== 'id')
            .map((c) => `${c} = excluded.${c}`)
            .join(', ')} WHERE ${t}.garden_id = excluded.garden_id`;
    out.push(db.prepare(sql).bind(JSON.stringify(rows)));
  }
  return out;
}

async function handleApi(request: Request, env: Env, migrations: Migration[]): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method;
  const enabled = !!(env.DB && env.VAATIKA_PASSWORD);

  if (method !== 'GET' && method !== 'HEAD') {
    // CSRF defence on top of the SameSite=Strict cookie: browsers never send this
    // header cross-site without a CORS preflight, which this API never grants.
    if (request.headers.get('X-Vaatika') !== '1') throw new HttpError(403, 'Missing X-Vaatika header');
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) throw new HttpError(403, 'Cross-origin request');
  }

  if (path === '/api/session' && method === 'GET') {
    if (!enabled) return json({ enabled: false, signedIn: false });
    return json({ enabled: true, signedIn: await isSignedIn(request, env.VAATIKA_PASSWORD!) });
  }
  if (!enabled) throw new HttpError(503, 'Cloud sync is not configured on this server');
  const db = env.DB!;
  const password = env.VAATIKA_PASSWORD!;
  await ensureMigrated(db, migrations);

  if (path === '/api/login' && method === 'POST') {
    const body = await readJson(request);
    const attempt = typeof body?.password === 'string' ? body.password : '';
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const result = await checkPassword(db, ip, attempt, password);
    if (result === 'locked') throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');
    if (result === 'wrong') throw new HttpError(401, 'That passphrase is not right');
    return json({ ok: true }, 200, { 'Set-Cookie': await createSession(password) });
  }
  if (path === '/api/logout' && method === 'POST')
    return json({ ok: true }, 200, { 'Set-Cookie': clearSession() });

  if (!(await isSignedIn(request, password))) throw new HttpError(401, 'Sign in first');
  const garden = await gardenRow(db);

  if (path === '/api/garden' && method === 'GET') {
    const results = await db.batch(
      TABLES.map((t) => db.prepare(`SELECT * FROM ${t} WHERE garden_id = ?1`).bind(garden.id)),
    );
    const rows = Object.fromEntries(
      TABLES.map((t, i) => [
        t,
        results[i].results.map((r) => {
          const row = { ...r };
          delete row.created_at;
          return row;
        }),
      ]),
    );
    return json({ garden, rows });
  }

  if (path === '/api/garden' && method === 'PUT') {
    const b = await readJson(request);
    const name = typeof b?.name === 'string' ? b.name.trim().slice(0, 80) : '';
    if (!name) throw new HttpError(400, 'Enter a garden name');
    const placeName = typeof b.placeName === 'string' ? b.placeName.slice(0, 200) : null;
    const lat = typeof b.latitude === 'number' && Math.abs(b.latitude) <= 90 ? b.latitude : null;
    const lon = typeof b.longitude === 'number' && Math.abs(b.longitude) <= 180 ? b.longitude : null;
    const units = b.units === 'imperial' ? 'imperial' : 'metric';
    await db
      .prepare(
        'UPDATE gardens SET name = ?1, place_name = ?2, latitude = ?3, longitude = ?4, units = ?5 WHERE id = ?6',
      )
      .bind(name, placeName, lat, lon, units, garden.id)
      .run();
    return json({ ok: true });
  }

  if (path === '/api/sync' && method === 'POST') {
    const changes = (await readJson(request)) as ChangeSet;
    const statements = syncStatements(db, garden.id, changes);
    const removedPhotos = (changes.delete as Record<string, string[]> | undefined)?.plant_photos ?? [];
    if (removedPhotos.length)
      // Runs before the plant_photos delete in the same transaction, while the rows still exist.
      statements.splice(
        1,
        0,
        db
          .prepare(
            'DELETE FROM photo_files WHERE garden_id = ?1 AND path IN (SELECT object_path FROM plant_photos WHERE garden_id = ?1 AND id IN (SELECT value FROM json_each(?2)))',
          )
          .bind(garden.id, JSON.stringify(removedPhotos)),
      );
    try {
      await db.batch(statements);
    } catch (e) {
      throw new HttpError(409, `Could not save: ${e instanceof Error ? e.message : String(e)}`);
    }
    return json({ ok: true });
  }

  if (path === '/api/photos' && method === 'POST') {
    const type = (request.headers.get('Content-Type') || '').split(';')[0].trim();
    const ext = PHOTO_TYPES[type];
    if (!ext) throw new HttpError(415, 'Upload a JPEG, PNG or WebP image');
    if (Number(request.headers.get('Content-Length') || 0) > MAX_PHOTO)
      throw new HttpError(413, 'That photo is too large');
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > MAX_PHOTO) throw new HttpError(413, 'That photo is too large');
    if (!looksLike(type, bytes)) throw new HttpError(415, 'That file is not a valid image');
    const key = `${garden.id}/${crypto.randomUUID()}.${ext}`;
    const now = Date.now();
    await db.batch([
      // Uploads that never made it into a sync (tab closed in between) are dropped after a day.
      db
        .prepare(
          'DELETE FROM photo_files WHERE garden_id = ?1 AND created_at < ?2 AND path NOT IN (SELECT object_path FROM plant_photos WHERE garden_id = ?1)',
        )
        .bind(garden.id, now - ORPHAN_MS),
      db
        .prepare(
          'INSERT INTO photo_files (path, garden_id, content_type, size, bytes, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)',
        )
        .bind(key, garden.id, type, bytes.length, bytes, now),
    ]);
    return json({ path: key }, 201);
  }

  if (path.startsWith('/api/photos/') && (method === 'GET' || method === 'HEAD')) {
    const key = decodeURIComponent(path.slice('/api/photos/'.length));
    if (!PHOTO_PATH.test(key) || !key.startsWith(`${garden.id}/`)) throw new HttpError(404, 'Not found');
    const file = await db
      .prepare('SELECT content_type, bytes FROM photo_files WHERE path = ?1 AND garden_id = ?2')
      .bind(key, garden.id)
      .first<{ content_type: string; bytes: ArrayBuffer | Uint8Array | number[] }>();
    if (!file) throw new HttpError(404, 'Not found');
    const etag = `"${key.split('/')[1]}"`;
    if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304 });
    // D1 returns BLOBs as an array of bytes; node:sqlite as a Uint8Array.
    const body = new Uint8Array(file.bytes as ArrayLike<number>);
    return new Response(method === 'HEAD' ? null : body, {
      headers: {
        'Content-Type': file.content_type,
        'Cache-Control': 'private, max-age=31536000, immutable',
        ETag: etag,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      },
    });
  }

  throw new HttpError(404, 'Not found');
}

/** Check the file signature so only real images reach the bucket. */
export function looksLike(type: string, b: Uint8Array) {
  if (type === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (type === 'image/webp')
    return (
      String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP'
    );
  return false;
}

export async function handle(request: Request, env: Env, migrations: Migration[]): Promise<Response> {
  try {
    return await handleApi(request, env, migrations);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong on the server' }, 500);
  }
}
