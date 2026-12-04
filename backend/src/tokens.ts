import { createHash, randomBytes, randomUUID } from 'node:crypto';

/** Opaque URL-safe secret (sessions, email tokens): 32 random bytes. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What the database stores of a token (BD11, BD12). */
export function sha256Hex(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export const newId = (): string => randomUUID();
