import type { FastifyBaseLogger } from 'fastify';
import type { Config } from './config.js';
import { insertPreparingChannel, runCreationOnce } from './creation.js';
import { uniqueViolation, type Db } from './db/index.js';
import { VERIFY_TTL_MS } from './mail-service.js';
import type { Mailer } from './mailer.js';
import { buildMail, mailLink } from './mail-templates.js';
import { hashPassword } from './passwords.js';
import type { SaasClient } from './saas/index.js';
import { newId, randomToken, sha256Hex } from './tokens.js';

/**
 * Local demo data (BD16, K8): the accounts of the mock's seed (`mock-server/README.md` "Demo
 * accounts"), without simulated viewers, replays or chat. Development only.
 */

/** The documented fake password of every demo account. */
export const DEMO_PASSWORD = 'Demo-Pass-1234';

interface DemoAccount {
  email: string;
  handle: string | null;
  displayName: string;
  role: 'user' | 'operator';
  verified: boolean;
  title?: string | null;
  /** `save_replays` of the channel (default true, like the mock seed). */
  replays?: boolean;
  /** Published through the fake's controls when `FAKE_SAAS_CONTROL_URL` is set. */
  live?: boolean;
}

const demo = (
  handle: string,
  displayName: string,
  title: string | null,
  live: boolean,
  replays: boolean,
): DemoAccount => ({
  email: `${handle}@example.com`,
  handle,
  displayName,
  role: 'user',
  verified: true,
  title,
  live,
  replays,
});

/** Same emails, handles, names, roles, verification states and titles as the mock seed. */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    email: 'operator@example.com',
    handle: null,
    displayName: 'Operator',
    role: 'operator',
    verified: true,
  },
  {
    email: 'unverified@example.com',
    handle: 'newbie',
    displayName: 'New Viewer',
    role: 'user',
    verified: false,
  },
  {
    email: 'streamer@example.com',
    handle: 'streamer',
    displayName: 'Demo Streamer',
    role: 'user',
    verified: true,
  },
  demo('aurora', 'Aurora Vale', 'Northern lights, live from Tromsø', true, true),
  demo('pixel_pete', 'Pixel Pete', 'Speedrun practice: any% in under 40 minutes', true, true),
  demo('chef_mia', 'Chef Mia', null, true, true),
  demo('lofi_luna', 'Lofi Luna', 'Lo-fi beats to study to', true, false),
  demo('trail_ben', 'Trail Ben', 'Morning hike', false, true),
  demo('synth_sam', 'Synth Sam', 'Modular synth jam', false, true),
  demo('quiet_kai', 'Quiet Kai', null, false, true),
  demo('retro_rita', 'Retro Rita', 'Retro console Friday', false, true),
];

export interface SeedDeps {
  config: Pick<Config, 'scryptN' | 'saasReconnectWindowSecs' | 'webOrigin'>;
  db: Db;
  saas: SaasClient;
  clock: () => number;
  log: Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;
  /** Sends the verification mail of the unverified demo account; omitted: no mail. */
  mailer?: Mailer;
  /** Base URL of the fake's controls (`FAKE_SAAS_CONTROL_URL`); unset: nothing is published. */
  controlUrl?: string;
  /** Test hook. */
  fetch?: typeof fetch;
}

export interface SeedSummary {
  /** Emails of the accounts made by this run. */
  created: string[];
  /** Demo accounts that already existed (kept as they are). */
  existing: number;
  /** SaaS live streams made by this run (a running backend's job may make some first). */
  streamsCreated: number;
  /** Handles published through the fake's controls. */
  published: string[];
  /** Things that did not work; the command exits non-zero when there are any. */
  problems: string[];
}

/** Idempotent: creates the demo accounts that do not exist yet, then (optionally) publishes. */
export async function runSeed(deps: SeedDeps): Promise<SeedSummary> {
  const { db, config, clock, log } = deps;
  const summary: SeedSummary = {
    created: [],
    existing: 0,
    streamsCreated: 0,
    published: [],
    problems: [],
  };

  let passwordHash: string | undefined;
  for (const account of DEMO_ACCOUNTS) {
    const taken = await db
      .selectFrom('users')
      .select('id')
      .where((eb) =>
        account.handle === null
          ? eb('email', '=', account.email)
          : eb.or([eb('email', '=', account.email), eb('handle', '=', account.handle)]),
      )
      .executeTakeFirst();
    if (taken) {
      summary.existing += 1;
      continue;
    }
    // One hash for all accounts (as the mock): they share the fake demo password.
    passwordHash ??= await hashPassword(DEMO_PASSWORD, config.scryptN);
    const id = newId();
    const now = new Date(clock());
    try {
      await db.transaction().execute(async (trx) => {
        await trx
          .insertInto('users')
          .values({
            id,
            email: account.email,
            password_hash: passwordHash as string,
            handle: account.handle,
            display_name: account.displayName,
            locale: 'en',
            role: account.role,
            email_verified: account.verified,
            created_at: now,
          })
          .execute();
        if (account.verified && account.role === 'user') {
          await insertPreparingChannel(trx, id, now, {
            title: account.title ?? null,
            save_replays: account.replays ?? true,
          });
        }
      });
    } catch (err) {
      if (uniqueViolation(err) === null) throw err;
      summary.existing += 1; // made by a concurrent run
      continue;
    }
    summary.created.push(account.email);
    if (!account.verified) await mailVerification(deps, id, account);
  }

  // Verified demo users get their channel through the creation function (BD10), no job needed.
  // Channels that already have a stream are skipped, so a second run does nothing here.
  // (A running backend's own job may make some of them first; those are not counted here.)
  for (let pass = 0; pass < 5; pass++) {
    const made = await runCreationOnce({ config, db, saas: deps.saas, clock, log });
    if (made === 0) break;
    summary.streamsCreated += made;
  }

  if (deps.controlUrl) await publishLive(deps, summary);
  return summary;
}

/** The verification mail of the unverified demo account (the mock keeps it in its mailbox). */
async function mailVerification(deps: SeedDeps, userId: string, account: DemoAccount) {
  if (!deps.mailer) return;
  const { db, config, clock } = deps;
  const token = randomToken();
  await db
    .insertInto('email_tokens')
    .values({
      token_sha256: sha256Hex(token),
      user_id: userId,
      kind: 'verify',
      expires_at: new Date(clock() + VERIFY_TTL_MS),
    })
    .execute();
  try {
    await deps.mailer.send(
      buildMail(
        'verify',
        account.email,
        'en',
        account.displayName,
        mailLink(config.webOrigin, 'verify', token),
      ),
    );
  } catch (err) {
    deps.log.warn({ err, email: account.email }, 'seed: sending the verification mail failed');
  }
}

/** Reads the stream key of each live demo channel and publishes it through the fake. */
async function publishLive(deps: SeedDeps, summary: SeedSummary): Promise<void> {
  const { db, saas } = deps;
  const doFetch = deps.fetch ?? fetch;
  const control = (deps.controlUrl as string).replace(/\/+$/, '');
  for (const account of DEMO_ACCOUNTS.filter((a) => a.live)) {
    const handle = account.handle as string;
    const channel = await db
      .selectFrom('channels')
      .innerJoin('users', 'users.id', 'channels.user_id')
      .select('channels.saas_live_stream_id')
      .where('users.handle', '=', handle)
      .executeTakeFirst();
    if (!channel?.saas_live_stream_id) {
      summary.problems.push(`@${handle}: the channel has no SaaS live stream yet; run seed again`);
      continue;
    }
    try {
      const stream = await saas.getLiveStream(channel.saas_live_stream_id);
      const res = await doFetch(`${control}/_fake/publish`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ stream_key: stream.stream_key }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        summary.problems.push(`@${handle}: publish answered HTTP ${res.status}`);
        continue;
      }
      summary.published.push(handle);
    } catch (err) {
      // No stream key, no API key in the message: only what failed.
      const reason = err instanceof Error ? err.message : 'unknown error';
      summary.problems.push(`@${handle}: ${reason}`);
    }
  }
}

/** The lines the command prints. */
export function formatSummary(summary: SeedSummary, controlUrl: string | undefined): string[] {
  const lines = [
    `Accounts: ${summary.created.length} created, ${summary.existing} already there.`,
    `SaaS live streams created: ${summary.streamsCreated}.`,
    controlUrl
      ? `Published: ${summary.published.length > 0 ? summary.published.map((h) => `@${h}`).join(', ') : 'none'}.`
      : 'Not published (set FAKE_SAAS_CONTROL_URL to publish the four demo live channels).',
  ];
  if (summary.created.length > 0) {
    lines.push(`Demo password of every account: ${DEMO_PASSWORD}`);
  }
  for (const p of summary.problems) lines.push(`Problem: ${p}`);
  return lines;
}
