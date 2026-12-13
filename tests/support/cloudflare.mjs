// In-process stand-ins for the D1 and R2 bindings: D1 on node:sqlite (the same
// SQLite engine family D1 runs), R2 on a Map. Enough for the Worker's API tests.
import { DatabaseSync } from 'node:sqlite';
import { readdir, readFile } from 'node:fs/promises';

class Statement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }
  bind(...values) {
    return new Statement(this.db, this.sql, values);
  }
  exec() {
    const stmt = this.db.prepare(this.sql);
    if (/^\s*(SELECT|PRAGMA\s+\w+\s*$)/i.test(this.sql)) return { results: stmt.all(...this.params) };
    stmt.run(...this.params);
    return { results: [] };
  }
  async first() {
    return this.exec().results[0] ?? null;
  }
  async all() {
    return this.exec();
  }
  async run() {
    return this.exec();
  }
}

export function createD1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  return {
    raw: db,
    prepare: (sql) => new Statement(db, sql),
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const out = statements.map((s) => s.exec());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

export function createR2() {
  const objects = new Map();
  return {
    objects,
    async put(key, value, options) {
      objects.set(key, { bytes: new Uint8Array(value), type: options?.httpMetadata?.contentType });
    },
    async get(key) {
      const o = objects.get(key);
      if (!o) return null;
      return {
        body: new Blob([o.bytes]).stream(),
        httpEtag: `"${key}"`,
        httpMetadata: { contentType: o.type },
      };
    },
    async delete(keys) {
      for (const k of [].concat(keys)) objects.delete(k);
    },
  };
}

const dir = new URL('../../migrations/', import.meta.url);
export async function loadMigrations() {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  return Promise.all(files.map(async (name) => ({ name, sql: await readFile(new URL(name, dir), 'utf8') })));
}
