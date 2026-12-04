import type { FastifyRequest } from 'fastify';
import type { Db } from './db/index.js';
import type { UserRow } from './db/schema.js';
import { sha256Hex } from './tokens.js';

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return undefined;
}

export function cookieHeader(token: string, secure: boolean, maxAge?: number): string {
  const parts = [`sid=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

/** The session of the request: a bearer token first, then the `sid` cookie. Suspended users have none. */
export async function authenticate(
  db: Db,
  req: FastifyRequest,
): Promise<{ user: UserRow; sessionHash: string } | null> {
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  const cookie = readCookie(req.headers.cookie, 'sid');
  for (const token of [bearer, cookie]) {
    if (!token) continue;
    const sessionHash = sha256Hex(token);
    const user = await db
      .selectFrom('sessions')
      .innerJoin('users', 'users.id', 'sessions.user_id')
      .selectAll('users')
      .where('sessions.token_sha256', '=', sessionHash)
      .where('users.suspended', '=', false)
      .executeTakeFirst();
    if (user) return { user, sessionHash };
  }
  return null;
}
