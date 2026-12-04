import type { Db } from './db/index.js';
import { uniqueViolation } from './db/index.js';
import { hashPassword } from './passwords.js';
import { newId } from './tokens.js';

export class OperatorExistsError extends Error {
  constructor(email: string) {
    super(`An account with the email ${email} already exists.`);
  }
}

export interface NewOperator {
  email: string;
  displayName: string;
  password: string;
}

/**
 * Creates an operator account (U1, C9): verified, no handle, no channel, locale `en`.
 * Refuses an email that is already registered.
 */
export async function createOperator(
  db: Db,
  input: NewOperator,
  options: { scryptN: number; now?: number },
): Promise<string> {
  const email = input.email.trim().toLowerCase();
  const id = newId();
  const passwordHash = await hashPassword(input.password, options.scryptN);
  try {
    await db
      .insertInto('users')
      .values({
        id,
        email,
        password_hash: passwordHash,
        handle: null,
        display_name: input.displayName,
        locale: 'en',
        role: 'operator',
        email_verified: true,
        created_at: new Date(options.now ?? Date.now()),
      })
      .execute();
  } catch (err) {
    if (uniqueViolation(err) !== null) throw new OperatorExistsError(email);
    throw err;
  }
  return id;
}
