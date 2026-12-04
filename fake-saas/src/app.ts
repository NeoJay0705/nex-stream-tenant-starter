import { createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { Domain, type BroadcastStatus, type Renditions, type Settings } from './domain.js';
import { registerPlayback } from './hls.js';
import { HttpProblem, PROBLEM_TYPE, badRequest, makeProblem, notFound } from './problem.js';
import { isValidId } from './ids.js';

export interface RateLimit {
  /** Tokens added per second. */
  perSec: number;
  /** Bucket capacity. */
  burst: number;
}

export interface FakeSaasOptions {
  /** The one accepted `Authorization: Bearer <apiKey>`. */
  apiKey: string;
  /** Base of `playback_url`, without trailing slash. */
  publicBaseUrl: string;
  /** Epoch milliseconds; default `Date.now`. Tests inject a manual clock. */
  clock?: () => number;
  /** Token bucket of the API key; default 10/s, burst 20. */
  rateLimit?: RateLimit;
  /** Directory with `seg_000.ts`…; default `fake-saas/media/hls`. */
  hlsDir?: string;
  logger?: boolean;
}

const DEFAULT_HLS_DIR = fileURLToPath(new URL('../media/hls', import.meta.url));
const RENDITIONS = ['source_only', 'abr'];
const STATUSES = ['live', 'interrupted', 'ended'];
const SHA = (s: string) => createHash('sha256').update(s).digest();

function parseSettings(body: unknown, allowWindow: boolean): Settings {
  if (body === undefined) return {};
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw badRequest('invalid JSON body: expected an object');
  }
  const out: Settings = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === 'renditions') {
      if (value === null) continue;
      if (typeof value !== 'string' || !RENDITIONS.includes(value)) {
        throw badRequest('renditions must be one of source_only, abr');
      }
      out.renditions = value as Renditions;
    } else if (key === 'reconnect_window_secs' && allowWindow) {
      if (value === null) continue;
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 1800) {
        throw badRequest('reconnect_window_secs must be between 0 and 1800');
      }
      out.reconnect_window_secs = value;
    } else {
      throw badRequest(`unknown field \`${key}\``);
    }
  }
  return out;
}

const encodeCursor = (createdAt: number, id: string): string =>
  Buffer.from(`${createdAt * 1000}:${id}`).toString('base64url');

function decodeCursor(cursor: string): { createdAt: number; id: string } {
  const invalid = () => badRequest('invalid cursor');
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw invalid();
  const text = Buffer.from(cursor, 'base64url').toString('utf8');
  const m = /^(-?\d+):(.+)$/.exec(text);
  if (!m) throw invalid();
  return { createdAt: Math.floor(Number(m[1]) / 1000), id: m[2]! };
}

/** One token bucket (refill `perSec`, cap `burst`) on the injected clock. */
class TokenBucket {
  private tokens: number;
  private last: number;

  constructor(
    private readonly limit: RateLimit,
    private readonly clock: () => number,
  ) {
    this.tokens = limit.burst;
    this.last = clock();
  }

  /** Takes a token; returns 0, or the whole seconds (≥ 1) to wait. */
  take(): number {
    const now = this.clock();
    const elapsed = Math.max(0, now - this.last) / 1000;
    this.last = now;
    this.tokens = Math.min(this.limit.burst, this.tokens + elapsed * this.limit.perSec);
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return 0;
    }
    return Math.max(1, Math.ceil((1 - this.tokens) / this.limit.perSec));
  }
}

/**
 * Builds the fake of the nex-stream S1 tenant API (design: `docs/…backend-s1_design.md` §3;
 * conventions of the SaaS S1 design §4.1). State is in memory.
 */
export function buildFakeSaas(options: FakeSaasOptions): FastifyInstance {
  const clock = options.clock ?? Date.now;
  const bucket = new TokenBucket(options.rateLimit ?? { perSec: 10, burst: 20 }, clock);
  const domain = new Domain(clock, options.publicBaseUrl);
  const keyDigest = SHA(options.apiKey);
  let fault: 'none' | 'unavailable' = 'none';

  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 64 * 1024 });

  // S1 reads the body as JSON whatever the content type; an empty body is "no fields".
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('*', { parseAs: 'string' }, (_req, body, done) => {
    const text = typeof body === 'string' ? body : body.toString('utf8');
    if (text.trim() === '') return done(null, undefined);
    try {
      done(null, JSON.parse(text));
    } catch (e) {
      done(badRequest(`invalid JSON body: ${(e as Error).message}`), undefined);
    }
  });

  const sendProblem = (reply: FastifyReply, problem: HttpProblem) =>
    reply
      .code(problem.status)
      .headers(problem.headers)
      .type(PROBLEM_TYPE)
      .send(problem.toProblem());

  app.setErrorHandler((error: Error & { statusCode?: number }, req, reply) => {
    if (error instanceof HttpProblem) return sendProblem(reply, error);
    const status = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    if (status >= 500) req.log.error(error);
    return reply
      .code(status)
      .type(PROBLEM_TYPE)
      .send(makeProblem(status, status >= 500 ? undefined : error.message));
  });
  app.setNotFoundHandler((_req, reply) =>
    reply.code(404).type(PROBLEM_TYPE).send(makeProblem(404)),
  );

  // ---- S1 API ----
  app.register(
    (v1, _opts, done) => {
      v1.addHook('onRequest', (req: FastifyRequest, _reply, hookDone) => {
        if (fault === 'unavailable') return hookDone(new HttpProblem(503, 'fault injected'));
        const m = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '');
        if (!m || !timingSafeEqual(SHA(m[1]!), keyDigest)) {
          return hookDone(new HttpProblem(401, 'missing or invalid API key'));
        }
        const wait = bucket.take();
        if (wait > 0) {
          return hookDone(
            new HttpProblem(429, 'rate limit exceeded', { 'retry-after': String(wait) }),
          );
        }
        hookDone();
      });
      v1.setNotFoundHandler((_req, reply) =>
        reply.code(404).type(PROBLEM_TYPE).send(makeProblem(404)),
      );

      const channelId = (id: string): string => {
        if (!isValidId('ch', id)) throw notFound();
        return id;
      };
      type IdParams = { Params: { id: string } };

      v1.post<{ Body: unknown }>('/live-streams', (req, reply) => {
        const created = domain.create(parseSettings(req.body, true));
        return reply.code(201).send(created);
      });
      v1.get<IdParams>('/live-streams/:id', (req) => domain.get(channelId(req.params.id)));
      v1.patch<IdParams & { Body: unknown }>('/live-streams/:id', (req) => {
        const id = channelId(req.params.id);
        return domain.update(id, parseSettings(req.body, false));
      });
      v1.delete<IdParams>('/live-streams/:id', (req, reply) => {
        domain.delete(channelId(req.params.id));
        return reply.code(204).send();
      });
      v1.post<IdParams>('/live-streams/:id/reset-stream-key', (req) =>
        domain.resetStreamKey(channelId(req.params.id)),
      );
      v1.post<IdParams>('/live-streams/:id/enable', (req) =>
        domain.enable(channelId(req.params.id)),
      );
      v1.post<IdParams>('/live-streams/:id/disable', (req) =>
        domain.disable(channelId(req.params.id)),
      );
      v1.post<IdParams>('/live-streams/:id/terminate', (req) =>
        domain.terminate(channelId(req.params.id)),
      );

      v1.get<{ Querystring: Record<string, unknown> }>('/broadcasts', (req) => {
        const q = req.query;
        for (const key of Object.keys(q)) {
          if (!['limit', 'cursor', 'live_stream_id', 'status'].includes(key)) {
            throw badRequest(`invalid query string: unknown field \`${key}\``);
          }
          if (typeof q[key] !== 'string') {
            throw badRequest(`invalid query string: duplicate field \`${key}\``);
          }
        }
        const status = q.status as string | undefined;
        if (status !== undefined && !STATUSES.includes(status)) {
          throw badRequest('status must be one of live, interrupted, ended');
        }
        let limit = 20;
        if (q.limit !== undefined) {
          if (!/^\d+$/.test(q.limit as string)) throw badRequest('invalid query string: limit');
          limit = Number(q.limit);
        }
        if (limit < 1 || limit > 100) throw badRequest('limit must be between 1 and 100');
        const after = q.cursor === undefined ? undefined : decodeCursor(q.cursor as string);
        const page = domain.listBroadcasts({
          liveStreamId: q.live_stream_id as string | undefined,
          status: status as BroadcastStatus | undefined,
          limit,
          after,
        });
        return {
          data: page.items,
          next_cursor:
            page.hasMore && page.last ? encodeCursor(page.last.createdAt, page.last.id) : null,
        };
      });
      v1.get<IdParams>('/broadcasts/:id', (req) => {
        if (!isValidId('bc', req.params.id)) throw notFound();
        return domain.getBroadcast(req.params.id);
      });
      done();
    },
    { prefix: '/v1' },
  );

  // ---- controls (outside S1, no auth) ----
  const streamKeyOf = (body: unknown): string => {
    const key = (body as { stream_key?: unknown } | undefined)?.stream_key;
    if (typeof key !== 'string' || key === '') throw badRequest('stream_key is required');
    return key;
  };
  app.post<{ Body: unknown }>('/_fake/publish', (req) => domain.publish(streamKeyOf(req.body)));
  app.post<{ Body: unknown }>('/_fake/disconnect', (req) =>
    domain.disconnect(streamKeyOf(req.body)),
  );
  app.post<{ Body: unknown }>('/_fake/fault', (req) => {
    const mode = (req.body as { mode?: unknown } | undefined)?.mode;
    if (mode !== 'none' && mode !== 'unavailable') {
      throw badRequest('mode must be one of none, unavailable');
    }
    fault = mode;
    return { mode };
  });

  registerPlayback(app, options.hlsDir ?? DEFAULT_HLS_DIR, domain, clock);
  return app;
}
