import { randomBytes, randomInt, randomUUID } from 'node:crypto';

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** Opaque URL-safe secret (sessions, email tokens). */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/** `nxsk_` + 40 base62 characters. */
export function newStreamKey(): string {
  let out = 'nxsk_';
  for (let i = 0; i < 40; i++) out += BASE62[randomInt(BASE62.length)];
  return out;
}

export const newId = (): string => randomUUID();
