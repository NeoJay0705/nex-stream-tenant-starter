import type { FastifyBaseLogger, FastifyRequest } from 'fastify';
import type { Config } from './config.js';
import type { Db } from './db/index.js';
import type { UserRow } from './db/schema.js';
import type { Mailer } from './mailer.js';
import type { SaasClient } from './saas/index.js';
import type { ViewerTracker } from './viewers.js';

/** The injectable dependencies of the application. */
export interface Deps {
  config: Config;
  db: Db;
  /** Milliseconds since the epoch; all expiry and timestamps use it. */
  clock: () => number;
  mailer: Mailer;
  /** The only way to reach the SaaS (BD7). */
  saas: SaasClient;
}

export interface AppContext extends Deps {
  log: FastifyBaseLogger;
  /** Viewer counts in memory (BD14). */
  viewers: ViewerTracker;
  /** Runs `work` detached from the request; failures are logged. `app.close()` waits for it. */
  background(work: () => Promise<void>, what: string): void;
  /** A password hash with the configured cost, used to equalise the timing of unknown logins. */
  dummyHash(): Promise<string>;
}

export interface Ctx {
  app: AppContext;
  req: FastifyRequest;
  /** Parsed JSON body (already validated against the contract). */
  body: Record<string, unknown>;
  params: Record<string, string>;
  query: Record<string, unknown>;
  user: UserRow | null;
  /** SHA-256 of the session token presented (cookie or bearer). */
  sessionHash: string | null;
}

export interface Result {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export type Handler = (ctx: Ctx) => Result | Promise<Result>;
export type Handlers = Record<string, Handler>;
