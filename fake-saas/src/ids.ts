import { randomInt } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** `len` uniformly random base62 characters from a CSPRNG. */
export function randomBase62(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** `<prefix>_` plus 22 base62 characters (S1 `common::id`). */
export const newId = (prefix: 'ch' | 'bc'): string => `${prefix}_${randomBase62(22)}`;

export const isValidId = (prefix: 'ch' | 'bc', s: string): boolean =>
  new RegExp(`^${prefix}_[0-9A-Za-z]{22}$`).test(s);

export const newStreamKey = (): string => `nxsk_${randomBase62(40)}`;
export const newPlaybackId = (): string => randomBase62(24);
