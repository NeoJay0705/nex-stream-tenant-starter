import type { Kysely } from 'kysely';
import type { AppContext } from './context.js';
import type { Database, UserRow } from './db/schema.js';
import { buildMail, mailLink, type MailKind } from './mail-templates.js';
import { randomToken, sha256Hex } from './tokens.js';

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;

/** Stores a new single-use token (its SHA-256) and returns the secret to mail. */
export async function issueEmailToken(
  db: Kysely<Database>,
  app: AppContext,
  userId: string,
  kind: MailKind,
): Promise<string> {
  const token = randomToken();
  const ttl = kind === 'verify' ? VERIFY_TTL_MS : RESET_TTL_MS;
  await db
    .insertInto('email_tokens')
    .values({
      token_sha256: sha256Hex(token),
      user_id: userId,
      kind,
      expires_at: new Date(app.clock() + ttl),
    })
    .execute();
  return token;
}

/** Sends the mail after the commit. A failure is logged and never reaches the caller (BD12). */
export async function deliverMail(
  app: AppContext,
  user: Pick<UserRow, 'id' | 'email' | 'locale' | 'display_name'>,
  kind: MailKind,
  token: string,
): Promise<void> {
  const link = mailLink(app.config.webOrigin, kind, token);
  const mail = buildMail(kind, user.email, user.locale, user.display_name, link);
  try {
    await app.mailer.send(mail);
  } catch (err) {
    app.log.error({ err, userId: user.id, kind }, 'sending the email failed');
  }
}
