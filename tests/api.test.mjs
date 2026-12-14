import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { handle, resetMigrationState } from '../worker/api.ts';
import { migrate, statements } from '../worker/migrate.ts';
import { COLUMNS } from '../worker/columns.ts';
import { MAX_FAILURES } from '../worker/auth.ts';
import { TABLES, diff, fromRows, isEmpty, toRows } from '../src/data/rows.ts';
import { chunkChanges } from '../src/data/api.ts';
import { createD1, loadMigrations } from './support/cloudflare.mjs';
import { sampleGarden } from './support/sample.mjs';
import { deletePlant } from '../src/garden-tools.ts';

const PASSWORD = 'mango season 2026';
const ORIGIN = 'https://vaatika.example.workers.dev';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const emptyRows = () => Object.fromEntries(TABLES.map((t) => [t, []]));
let env, migrations, cookie;

async function call(path, { method = 'GET', body, headers = {}, auth = true, raw } = {}) {
  const h = { ...headers };
  if (method !== 'GET') h['X-Vaatika'] ??= '1';
  if (auth && cookie) h.Cookie = cookie;
  if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
  const res = await handle(
    new Request(ORIGIN + path, {
      method,
      headers: h,
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    }),
    env,
    migrations,
  );
  const type = res.headers.get('Content-Type') || '';
  return { res, status: res.status, data: type.includes('json') ? await res.json() : null };
}

async function signIn() {
  const { res, status } = await call('/api/login', {
    method: 'POST',
    body: { password: PASSWORD },
    auth: false,
  });
  assert.equal(status, 200);
  cookie = res.headers.get('Set-Cookie').split(';')[0];
}

beforeEach(async () => {
  resetMigrationState();
  migrations ??= await loadMigrations();
  env = { DB: createD1(), VAATIKA_PASSWORD: PASSWORD };
  cookie = undefined;
});

test('migration files split into statements and apply once', async () => {
  const sql = await readFile(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
  assert.ok(statements(sql).length > 10);
  assert.ok(statements(sql).every((s) => !s.includes('--')));
  assert.deepEqual(await migrate(env.DB, migrations), [
    '0001_init.sql',
    '0002_photo_files.sql',
    '0003_dead_plants_units.sql',
    '0004_unified_inventory.sql',
    '0005_drop_deleted_item_purchases.sql',
    '0006_care_batches.sql',
  ]);
  assert.deepEqual(await migrate(env.DB, migrations), []);
  const tables = env.DB.raw
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((r) => r.name);
  for (const t of [...TABLES, 'gardens', 'photo_files', 'd1_migrations']) assert.ok(tables.includes(t), t);
});

test('schema has every column the app writes, and the API accepts no others', async () => {
  await migrate(env.DB, migrations);
  const rows = toRows(sampleGarden(), 'g');
  for (const t of TABLES) {
    const cols = env.DB.raw
      .prepare(`PRAGMA table_info(${t})`)
      .all()
      .map((c) => c.name);
    for (const c of COLUMNS[t]) assert.ok(cols.includes(c), `${t}.${c} missing in schema`);
    for (const r of rows[t]) for (const k of Object.keys(r)) assert.ok(COLUMNS[t].includes(k), `${t}.${k}`);
  }
});

test('sync is off until the database and passphrase are both configured', async () => {
  env = { DB: env.DB };
  assert.deepEqual((await call('/api/session')).data, { enabled: false, signedIn: false });
  assert.equal((await call('/api/garden')).status, 503);
});

test('sign in with the passphrase; wrong ones are rate limited', async () => {
  assert.deepEqual((await call('/api/session')).data, { enabled: true, signedIn: false });
  assert.equal((await call('/api/garden')).status, 401);
  const wrong = () =>
    call('/api/login', {
      method: 'POST',
      body: { password: 'nope' },
      headers: { 'CF-Connecting-IP': '1.2.3.4' },
    });
  assert.equal((await wrong()).status, 401);
  for (let i = 1; i < MAX_FAILURES; i++) await wrong();
  assert.equal((await wrong()).status, 429);
  // Another address is not locked out.
  await signIn();
  const { res } = await call('/api/login', { method: 'POST', body: { password: PASSWORD } });
  assert.match(res.headers.get('Set-Cookie'), /HttpOnly; Secure; SameSite=Strict/);
  assert.deepEqual((await call('/api/session')).data, { enabled: true, signedIn: true });
});

test('forged, tampered and cross-site requests are refused', async () => {
  await signIn();
  const [name, token] = cookie.split('=');
  const [v, exp, mac] = token.split('.');
  cookie = `${name}=${v}.${Number(exp) + 1000}.${mac}`;
  assert.equal((await call('/api/garden')).status, 401);
  await signIn();
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: {}, headers: { 'X-Vaatika': '' } })).status,
    403,
  );
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: {}, headers: { Origin: 'https://evil.example' } }))
      .status,
    403,
  );
  env.VAATIKA_PASSWORD = 'a new passphrase';
  assert.equal((await call('/api/garden')).status, 401, 'changing the secret signs everyone out');
});

test('a garden survives a round trip through D1', async () => {
  await signIn();
  const first = await call('/api/garden');
  assert.equal(first.status, 200);
  const gid = first.data.garden.id;
  assert.equal(first.data.garden.name, 'My rooftop garden');
  const g = sampleGarden();
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: diff(emptyRows(), toRows(g, gid)) })).status,
    200,
  );
  const back = fromRows((await call('/api/garden')).data.rows);
  const d = diff(toRows(g, gid), toRows(back, gid));
  assert.ok(isEmpty(d), JSON.stringify(d));
  assert.equal((await call('/api/garden')).data.garden.id, gid, 'one garden, reused');

  // Edits and deletes.
  const next = { ...back, observations: [], products: [{ ...back.products[0], quantity: 2 }] };
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: diff(toRows(back, gid), toRows(next, gid)) })).status,
    200,
  );
  const again = fromRows((await call('/api/garden')).data.rows);
  assert.equal(again.observations.length, 0);
  assert.equal(again.products[0].quantity, 2);
});

test('large change sets are split into pieces that apply to the same result', async () => {
  await signIn();
  const gid = (await call('/api/garden')).data.garden.id;
  const g = sampleGarden();
  for (let i = 0; i < 300; i++)
    g.care.push({
      id: crypto.randomUUID(),
      plantId: g.plants[0].id,
      activity: 'Water',
      date: '2026-12-10',
      notes: 'x'.repeat(50),
    });
  const pieces = chunkChanges(diff(emptyRows(), toRows(g, gid)), 8000);
  assert.ok(pieces.length > 3);
  for (const p of pieces) assert.equal((await call('/api/sync', { method: 'POST', body: p })).status, 200);
  const back = fromRows((await call('/api/garden')).data.rows);
  assert.equal(back.care.length, 301);
});

test('settings are saved on the garden row', async () => {
  await signIn();
  const body = { name: 'Chhat', placeName: 'Jaipur', latitude: 26.9, longitude: 75.8 };
  assert.equal((await call('/api/garden', { method: 'PUT', body })).status, 200);
  const { garden } = (await call('/api/garden')).data;
  assert.deepEqual(
    [garden.name, garden.place_name, garden.latitude, garden.longitude],
    ['Chhat', 'Jaipur', 26.9, 75.8],
  );
  assert.equal((await call('/api/garden', { method: 'PUT', body: { name: ' ' } })).status, 400);
});

test('length units default to metric and are saved on the garden row', async () => {
  await signIn();
  assert.equal((await call('/api/garden')).data.garden.units, 'metric');
  await call('/api/garden', { method: 'PUT', body: { name: 'Chhat', units: 'imperial' } });
  assert.equal((await call('/api/garden')).data.garden.units, 'imperial');
  await call('/api/garden', { method: 'PUT', body: { name: 'Chhat', units: 'cubits' } });
  assert.equal((await call('/api/garden')).data.garden.units, 'metric', 'unknown units fall back to metric');
});

test('a dead plant round trips, and archived plants become dead in the migration', async () => {
  // Apply only the first two migrations, store an archived plant the old way, then upgrade.
  await migrate(
    env.DB,
    migrations.filter((m) => m.name < '0003'),
  );
  const gid = crypto.randomUUID();
  const zone = crypto.randomUUID();
  const db = env.DB.raw;
  db.prepare("INSERT INTO gardens (id, name) VALUES (?, 'G')").run(gid);
  db.prepare("INSERT INTO zones (id, garden_id, name, width, length) VALUES (?, ?, 'Z', 2, 2)").run(
    zone,
    gid,
  );
  const ins = db.prepare(
    "INSERT INTO plants (id, garden_id, zone_id, name, archived_at) VALUES (?, ?, ?, 'Tulsi', ?)",
  );
  ins.run('old-archived', gid, zone, '2026-11-20T08:00:00.000Z');
  ins.run('old-living', gid, zone, null);
  assert.deepEqual(await migrate(env.DB, migrations), [
    '0003_dead_plants_units.sql',
    '0004_unified_inventory.sql',
    '0005_drop_deleted_item_purchases.sql',
    '0006_care_batches.sql',
  ]);
  const rows = db.prepare('SELECT id, died_on, death_note, archived_at FROM plants ORDER BY id').all();
  assert.equal(rows[0].id, 'old-archived');
  assert.equal(rows[0].died_on, '2026-11-20');
  assert.match(rows[0].death_note, /archived/);
  assert.equal(rows[0].archived_at, null);
  assert.equal(rows[1].died_on, null, 'living plants stay alive');

  await signIn();
  const back = fromRows((await call('/api/garden')).data.rows);
  const id = (await call('/api/garden')).data.garden.id;
  const g = {
    ...back,
    plants: back.plants.map((p) =>
      p.id === 'old-living' ? { ...p, diedOn: '2026-12-01', deathNote: 'Frost' } : p,
    ),
  };
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: diff(toRows(back, id), toRows(g, id)) })).status,
    200,
  );
  const again = fromRows((await call('/api/garden')).data.rows);
  const p = again.plants.find((x) => x.id === 'old-living');
  assert.deepEqual([p.diedOn, p.deathNote], ['2026-12-01', 'Frost']);
});

test('sync rejects unknown tables, unknown columns and rows of another garden', async () => {
  await signIn();
  const gid = (await call('/api/garden')).data.garden.id;
  const zone = { id: crypto.randomUUID(), garden_id: gid, name: 'Z', width: 1, length: 1 };
  const bad = [
    { upsert: { users: [zone] }, delete: {} },
    { upsert: { zones: [{ ...zone, 'name) VALUES (1); DROP TABLE zones; --': 1 }] }, delete: {} },
    { upsert: { zones: [{ ...zone, garden_id: crypto.randomUUID() }] }, delete: {} },
    { upsert: { zones: [{ ...zone, name: { nested: true } }] }, delete: {} },
    { upsert: {}, delete: { zones: [1] } },
  ];
  for (const b of bad)
    assert.ok(
      [400, 403].includes((await call('/api/sync', { method: 'POST', body: b })).status),
      JSON.stringify(b),
    );
  assert.equal(fromRows((await call('/api/garden')).data.rows).zones.length, 0);
});

test('a failing batch applies nothing', async () => {
  await signIn();
  const gid = (await call('/api/garden')).data.garden.id;
  const zone = { id: crypto.randomUUID(), garden_id: gid, name: 'Z', width: 1, length: 1 };
  const orphan = {
    id: crypto.randomUUID(),
    garden_id: gid,
    zone_id: crypto.randomUUID(),
    name: 'P',
    stage: 'Seedling',
  };
  const r = await call('/api/sync', {
    method: 'POST',
    body: { upsert: { zones: [zone], plants: [orphan] }, delete: {} },
  });
  assert.equal(r.status, 409);
  assert.equal(fromRows((await call('/api/garden')).data.rows).zones.length, 0);
});

test('photos are stored in D1, served only to the owner, and removed with their row', async () => {
  await signIn();
  const gid = (await call('/api/garden')).data.garden.id;
  assert.equal(
    (await call('/api/photos', { method: 'POST', raw: JPEG, headers: { 'Content-Type': 'image/gif' } }))
      .status,
    415,
  );
  assert.equal(
    (
      await call('/api/photos', {
        method: 'POST',
        raw: new TextEncoder().encode('<svg/>'),
        headers: { 'Content-Type': 'image/jpeg' },
      })
    ).status,
    415,
  );
  assert.equal(
    (
      await call('/api/photos', {
        method: 'POST',
        raw: new Uint8Array(1_600_000).fill(0xff),
        headers: { 'Content-Type': 'image/jpeg' },
      })
    ).status,
    413,
  );
  const up = await call('/api/photos', {
    method: 'POST',
    raw: JPEG,
    headers: { 'Content-Type': 'image/jpeg' },
  });
  assert.equal(up.status, 201);
  const path = up.data.path;
  assert.ok(path.startsWith(`${gid}/`));

  const got = await call(`/api/photos/${path}`);
  assert.equal(got.status, 200);
  assert.deepEqual(new Uint8Array(await got.res.arrayBuffer()), JPEG);
  assert.match(got.res.headers.get('Cache-Control'), /private/);
  assert.equal((await call(`/api/photos/${path}`, { auth: false })).status, 401);
  assert.equal((await call(`/api/photos/${crypto.randomUUID()}/${crypto.randomUUID()}.jpg`)).status, 404);

  const g = sampleGarden();
  const photo = { id: crypto.randomUUID(), date: '2026-12-12', path, url: '' };
  g.plants[0].photos = [photo];
  await call('/api/sync', { method: 'POST', body: diff(emptyRows(), toRows(g, gid)) });
  const back = fromRows((await call('/api/garden')).data.rows);
  assert.equal(back.plants[0].photos[0].path, path);
  const without = { ...g, plants: [{ ...g.plants[0], photos: [] }] };
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: diff(toRows(g, gid), toRows(without, gid)) })).status,
    200,
  );
  assert.equal((await call(`/api/photos/${path}`)).status, 404);
  assert.equal(env.DB.raw.prepare('SELECT count(*) AS n FROM photo_files').get().n, 0);
});

test('deleting a plant removes its history and photos but keeps linked purchases', async () => {
  await signIn();
  const gid = (await call('/api/garden')).data.garden.id;
  const path = (
    await call('/api/photos', { method: 'POST', raw: JPEG, headers: { 'Content-Type': 'image/jpeg' } })
  ).data.path;
  const g = sampleGarden();
  const plantId = g.plants[0].id;
  g.plants[0].photos = [{ id: crypto.randomUUID(), date: '2026-12-12', path, url: '' }];
  g.expenses[0].plantId = plantId;
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: diff(emptyRows(), toRows(g, gid)) })).status,
    200,
  );
  const next = deletePlant(g, plantId);
  // Sync exactly as the app does: deletes go in their own request, before any upserts.
  for (const piece of chunkChanges(diff(toRows(g, gid), toRows(next, gid))))
    assert.equal(
      (await call('/api/sync', { method: 'POST', body: piece })).status,
      200,
      JSON.stringify(piece),
    );
  const back = fromRows((await call('/api/garden')).data.rows);
  assert.equal(back.plants.length, 0);
  assert.equal(back.care.length, 0);
  assert.equal(back.careRules.length, 0);
  assert.equal(back.careSkips.length, 0);
  assert.equal(back.observations.length, 0);
  assert.equal(back.expenses.length, 1);
  assert.equal(back.expenses[0].plantId, undefined);
  assert.equal((await call(`/api/photos/${path}`)).status, 404);
});

test('uploads never synced are cleaned up after a day', async () => {
  await signIn();
  const upload = () =>
    call('/api/photos', { method: 'POST', raw: JPEG, headers: { 'Content-Type': 'image/jpeg' } });
  const orphan = (await upload()).data.path;
  env.DB.raw.prepare('UPDATE photo_files SET created_at = created_at - 90000000 WHERE path = ?').run(orphan);
  const fresh = (await upload()).data.path;
  const paths = env.DB.raw
    .prepare('SELECT path FROM photo_files')
    .all()
    .map((r) => r.path);
  assert.deepEqual(paths, [fresh]);
});

test('unknown API paths are 404 JSON', async () => {
  await signIn();
  const r = await call('/api/nope');
  assert.equal(r.status, 404);
  assert.equal(r.data.error, 'Not found');
});

test('equipment becomes tools in the migration, and a broken tool round trips', async () => {
  await migrate(
    env.DB,
    migrations.filter((m) => m.name < '0004'),
  );
  const gid = crypto.randomUUID();
  const db = env.DB.raw;
  db.prepare("INSERT INTO gardens (id, name) VALUES (?, 'G')").run(gid);
  db.prepare(
    "INSERT INTO inventory (id, garden_id, name, unit, quantity, category) VALUES ('t', ?, 'Shears', 'pieces', 1, 'Equipment')",
  ).run(gid);
  db.prepare(
    "INSERT INTO purchases (id, garden_id, product_id, description, category, amount, purchased_on, quantity) VALUES ('e', ?, 't', 'Shears', 'Equipment', 450, '2026-12-01', 1)",
  ).run(gid);
  assert.deepEqual(await migrate(env.DB, migrations), [
    '0004_unified_inventory.sql',
    '0005_drop_deleted_item_purchases.sql',
    '0006_care_batches.sql',
  ]);
  assert.equal(db.prepare("SELECT category FROM inventory WHERE id = 't'").get().category, 'Tools');
  assert.equal(db.prepare("SELECT category FROM purchases WHERE id = 'e'").get().category, 'Tools');

  await signIn();
  const { retireItem } = await import('../src/inventory.ts');
  const back = fromRows((await call('/api/garden')).data.rows);
  const id = (await call('/api/garden')).data.garden.id;
  assert.equal(back.products[0].category, 'Tools');
  const g = retireItem(back, 't', 'Broken', '2026-12-10', 'Blade snapped');
  assert.equal(
    (await call('/api/sync', { method: 'POST', body: diff(toRows(back, id), toRows(g, id)) })).status,
    200,
  );
  const again = fromRows((await call('/api/garden')).data.rows);
  const t = again.products.find((x) => x.id === 't');
  assert.deepEqual(
    [t.quantity, t.retiredOn, t.retiredReason, t.retiredNote],
    [0, '2026-12-10', 'Broken', 'Blade snapped'],
  );
  const move = again.stock.find((s) => s.productId === 't');
  assert.deepEqual([move.reason, move.delta, move.note], ['Broken', -1, 'Blade snapped']);
});

test('purchases of deleted items are removed from spending in the migration', async () => {
  await migrate(
    env.DB,
    migrations.filter((m) => m.name < '0005'),
  );
  const gid = crypto.randomUUID();
  const db = env.DB.raw;
  db.prepare("INSERT INTO gardens (id, name) VALUES (?, 'G')").run(gid);
  db.prepare(
    "INSERT INTO inventory (id, garden_id, name, unit, quantity, category) VALUES ('kept', ?, 'Compost', 'kg', 1, 'Fertilizers')",
  ).run(gid);
  const buy = db.prepare(
    "INSERT INTO purchases (id, garden_id, product_id, description, category, amount, purchased_on, quantity) VALUES (?, ?, ?, ?, 'Fertilizers', ?, '2026-12-01', ?)",
  );
  buy.run('of-kept-item', gid, 'kept', 'Compost', 100, 1);
  buy.run('of-deleted-item', gid, null, 'Neem oil', 250, 100);
  buy.run('standalone', gid, null, 'Gardener visit', 300, null);
  assert.deepEqual(await migrate(env.DB, migrations), [
    '0005_drop_deleted_item_purchases.sql',
    '0006_care_batches.sql',
  ]);
  assert.deepEqual(
    db
      .prepare('SELECT id FROM purchases ORDER BY id')
      .all()
      .map((r) => r.id),
    ['of-kept-item', 'standalone'],
  );
});
