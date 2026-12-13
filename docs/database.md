# Database

Supabase (Postgres, Auth, Storage). Migrations live in `supabase/migrations` and are applied in filename order.

## Model

- `gardens` (owner, name, location for weather) and `garden_members` (`editor` or `viewer`). `garden_access(g, write)`
  is the single permission check used by every policy.
- Garden data tables all carry `garden_id`, with composite foreign keys so rows can never point across gardens:
  `zones`, `plants`, `plant_photos`, `inventory`, `purchases`, `stock_movements`, `care_activities`, `care_rules`,
  `care_skips`, `garden_observations` (growth, harvest, pest, diary), `sowings`, `care_schedules`, `notifications`.
- Photos are stored in the private `plant-photos` bucket under `<garden_id>/<photo_id>.jpg`; storage policies reuse
  `garden_access` on the first folder.

## How the app saves

`src/data/rows.ts` maps the in-memory garden to rows and diffs two snapshots. `CloudStore.save` sends only the changed rows
to `apply_garden_changes(g, changes)`, which applies deletes (children first) and upserts (parents first) in one
transaction. It is `SECURITY INVOKER`, so row level security still decides what the caller may touch, and any invalid row
rolls back the whole save. Saves are queued so they never overlap; a failed save keeps the last synced snapshot, and the
next save or “Try again” resends everything pending.

## Tests

`npm test` runs the migrations and seed against PGlite (in-memory Postgres) with a minimal stand-in for Supabase's `auth`
schema, then checks access control for owners, viewers and strangers, rollback on invalid rows, and a full garden round
trip through the sync function.

## Known limits

- Last write wins between two devices editing the same row at the same moment. Fine for a family garden; add an
  `updated_at` check if that changes.
- Stock quantities are computed in the client. Two people logging fertilizer from the same bag at once could race.
- Photos taken in local mode stay in that browser; they are not uploaded when moving data to the cloud.
- Member invitations need a UI (today the owner adds members by user id in SQL).
