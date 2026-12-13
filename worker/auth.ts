// Single-owner sign-in. The owner's passphrase lives in the VAATIKA_PASSWORD Worker
// secret; signing in exchanges it for an HttpOnly session cookie signed with a key
// derived from that passphrase, so changing the secret signs every device out.
import type { D1Database } from './types.ts';

export const COOKIE = '__Host-vaatika_session';
const SESSION_DAYS = 90;
const WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES = 10;

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

async function key(password: string) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`vaatika-session-v1:${password}`));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
const sign = async (password: string, data: string) =>
  b64url(await crypto.subtle.sign('HMAC', await key(password), enc.encode(data)));

/** Constant-time comparison of two strings, by comparing their HMACs. */
async function same(a: string, b: string) {
  const k = await key('compare');
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.sign('HMAC', k, enc.encode(s))));
  const u = new Uint8Array(x);
  const v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

export async function createSession(password: string, now = Date.now()) {
  const expires = now + SESSION_DAYS * 864e5;
  const token = `v1.${expires}.${await sign(password, `v1.${expires}`)}`;
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
}
export const clearSession = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export async function isSignedIn(request: Request, password: string, now = Date.now()) {
  const cookie = request.headers.get('Cookie') || '';
  const token = cookie
    .split(/;\s*/)
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  const [version, expires, mac] = (token || '').split('.');
  if (version !== 'v1' || !mac || !(Number(expires) > now)) return false;
  return same(mac, await sign(password, `v1.${expires}`));
}

/** Check a sign-in attempt, allowing MAX_FAILURES wrong passphrases per address per 15 minutes. */
export async function checkPassword(
  db: D1Database,
  ip: string,
  attempt: string,
  password: string,
  now = Date.now(),
) {
  await db
    .prepare('DELETE FROM login_attempts WHERE attempted_at < ?1')
    .bind(now - WINDOW_MS)
    .run();
  const row = await db
    .prepare('SELECT count(*) AS n FROM login_attempts WHERE ip = ?1')
    .bind(ip)
    .first<{ n: number }>();
  if ((row?.n ?? 0) >= MAX_FAILURES) return 'locked' as const;
  if (await same(attempt, password)) return 'ok' as const;
  await db.prepare('INSERT INTO login_attempts (ip, attempted_at) VALUES (?1, ?2)').bind(ip, now).run();
  return 'wrong' as const;
}
