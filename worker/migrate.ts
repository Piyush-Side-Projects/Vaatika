// Applies migrations/*.sql to D1 on first use, so a fresh database works without a
// manual `wrangler d1 migrations apply`. Uses wrangler's own bookkeeping table, so
// the CLI and the Worker agree on what has been applied.
import type { D1Database, Migration } from './types.ts';

const BOOKKEEPING = `CREATE TABLE IF NOT EXISTS d1_migrations(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
)`;

/** Split a migration file into statements: strip `--` comment lines, split on a `;` that ends a line. */
export function statements(sql: string): string[] {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(/;\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function migrate(db: D1Database, migrations: Migration[]): Promise<string[]> {
  await db.prepare(BOOKKEEPING).run();
  const { results } = await db.prepare('SELECT name FROM d1_migrations').all<{ name: string }>();
  const done = new Set(results.map((r) => r.name));
  const applied: string[] = [];
  for (const m of [...migrations].sort((a, b) => a.name.localeCompare(b.name))) {
    if (done.has(m.name)) continue;
    // One transaction per file. If another isolate applies the same file at the same
    // moment, the unique name makes one of the two batches fail and roll back.
    try {
      await db.batch([
        ...statements(m.sql).map((s) => db.prepare(s)),
        db.prepare('INSERT INTO d1_migrations (name) VALUES (?1)').bind(m.name),
      ]);
      applied.push(m.name);
    } catch (e) {
      const again = await db
        .prepare('SELECT 1 AS ok FROM d1_migrations WHERE name = ?1')
        .bind(m.name)
        .first();
      if (!again) throw e;
    }
  }
  return applied;
}
