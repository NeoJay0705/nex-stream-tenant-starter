import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const KEY_LEN = 32;
const R = 8;
const P = 1;
/** Memory limit for scrypt; N = 2^17 with r = 8 needs 128 MiB. */
const MAXMEM = 256 * 1024 * 1024;

function derive(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LEN, { N: n, r, p, maxmem: MAXMEM }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

/** Format: `scrypt$<N>$<r>$<p>$<salt base64url>$<hash base64url>` (parameters travel with the hash). */
export async function hashPassword(password: string, n: number): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, n, R, P);
  return `scrypt$${n}$${R}$${P}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, nText, rText, pText, saltText, hashText] = stored.split('$');
  const n = Number(nText);
  const r = Number(rText);
  const p = Number(pText);
  if (scheme !== 'scrypt' || !saltText || !hashText) return false;
  if (![n, r, p].every((v) => Number.isInteger(v) && v > 0) || 128 * n * r >= MAXMEM) return false;
  const expected = Buffer.from(hashText, 'base64url');
  const actual = await derive(password, Buffer.from(saltText, 'base64url'), n, r, p);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
