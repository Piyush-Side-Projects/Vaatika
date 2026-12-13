# Database and API

Cloudflare D1 (SQLite) for the ledger and photos, bound to the `vaatika` Worker. Migrations live in
`migrations/` and are applied in filename order, by the Worker itself on first use (`worker/migrate.ts`) or by
`wrangler d1 migrations apply`. Both record applied files in Wrangler's `d1_migrations` table.

## Adding a migration

1. Add `migrations/000N_name.sql`. Keep one statement per `;` at the end of a line (the Worker splits on that) and no
   triggers.
2. Import it in `worker/index.ts` and add it to `MIGRATIONS`.
3. `npm test` applies every file to a fresh database.

## Model

- `gardens`: name and location for weather. Single owner today, so the Worker uses the first garden and creates it on
  first sign-in.
- Garden data tables all carry `garden_id`: `zones`, `plants`, `plant_photos`, `inventory`, `purchases`,
  `stock_movements`, `care_activities`, `care_rules`, `care_skips`, `garden_observations` (growth, harvest, pest,
  diary), `sowings`. Foreign keys and check constraints mirror the client's rules.
- `login_attempts`: failed sign-ins, for rate limiting.
- `photo_files`: one compressed image per row (BLOB, at most 1.5 MB, under D1's 2 MB row limit), keyed by
  `<garden_id>/<uuid>.<ext>`; `plant_photos.object_path` points at it. Deleting the `plant_photos` row through sync
  deletes the file in the same transaction. Uploads that were never synced are removed after a day.
- Size: D1's free plan allows 500 MB per database (5 GB per account), about 1,500+ photos at ~300 KB.

## API

All under `/api`, JSON, `Cache-Control: no-store`. Every request except `GET /api/session` and `POST /api/login` needs
the session cookie. Every non-GET request needs the header `X-Vaatika: 1` and, if the browser sends `Origin`, the same
origin (CSRF defence on top of the SameSite=Strict cookie).

| Route                                 | Purpose                                                                                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| `GET /api/session`                    | `{ enabled, signedIn }`. `enabled` is false until D1 and `VAATIKA_PASSWORD` are both present |
| `POST /api/login` `{ password }`      | Sets the session cookie                                                                      |
| `POST /api/logout`                    | Clears it                                                                                    |
| `GET /api/garden`                     | `{ garden, rows }`: every table's rows for the garden                                        |
| `PUT /api/garden`                     | Name and weather location                                                                    |
| `POST /api/sync` `{ upsert, delete }` | Applies a change set in one transaction                                                      |
| `POST /api/photos`                    | Image bytes in, `{ path }` out                                                               |
| `GET /api/photos/<path>`              | The image, `Cache-Control: private, immutable`                                               |

## How the app saves

`src/data/rows.ts` maps the in-memory garden to rows and diffs two snapshots. `CloudStore` sends only the changed rows to
`/api/sync`. The Worker checks every table and column name against an allow list (`worker/columns.ts`), rejects rows of
another garden and non-scalar values, then runs deletes (children first) and upserts (parents first, one
`INSERT … SELECT … FROM json_each(?)` per table) in one D1 batch, so an invalid row rolls back the whole save. Very large
change sets (for example a first import) are split into pieces of about 512 KB; each piece is idempotent, so a retry
resends only what is still different.

`CloudStore` also keeps `{ synced, garden }` in `localStorage` (`vaatika.cloud`). Offline, saves land there and the
difference is pushed on the next save, on reconnect, or on the next load.

## Tests

`npm test` runs `tests/api.test.mjs`: the real Worker handler against the real migrations on `node:sqlite` (a D1
stand-in). It covers migrations, sign-in and rate limiting, forged cookies, CSRF checks, a full
garden round trip, chunked sync, allow-list and cross-garden rejection, rollback, and photo upload, serving and deletion.

## Known limits

- Last write wins between two devices editing the same row at the same moment. Fine for one owner; add an
  `updated_at` check if that changes.
- Stock quantities are computed in the client.
- Photos share the database's size limit. If the garden outgrows it, move `photo_files` to R2 or Workers Paid.
- One owner, one passphrase. Family sharing would need per-person accounts (for example Cloudflare Access in front of
  the Worker, or email one-time codes).
