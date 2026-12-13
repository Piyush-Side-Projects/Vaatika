// The small slice of the Cloudflare D1 and R2 binding APIs the Worker uses. Declared
// here so the Worker type-checks with the app's tsconfig and tests can supply fakes.

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
}
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  /** Runs the statements in one transaction: all succeed or none apply. */
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

export interface R2ObjectBody {
  body: ReadableStream;
  httpEtag: string;
  httpMetadata?: { contentType?: string };
}
export interface R2Bucket {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(keys: string | string[]): Promise<void>;
}

export interface Env {
  DB?: D1Database;
  PHOTOS?: R2Bucket;
  ASSETS?: { fetch(request: Request): Promise<Response> };
  /** Owner passphrase, set as a Worker secret. Cloud sync stays off until it is set. */
  VAATIKA_PASSWORD?: string;
}

export type Migration = { name: string; sql: string };
