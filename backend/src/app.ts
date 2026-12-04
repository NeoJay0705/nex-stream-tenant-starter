import multipart from '@fastify/multipart';
import { type FastifyReply, type FastifyRequest, fastify } from 'fastify';
import type { FastifyInstance, FastifyServerOptions } from 'fastify';
import { authenticate } from './auth.js';
import { loadContract, toFieldErrors, type Contract, type Operation } from './contract.js';
import type { AppContext, Ctx, Deps, Handlers } from './context.js';
import { hashPassword } from './passwords.js';
import {
  ApiError,
  makeProblem,
  notFound,
  unauthenticated,
  validationFailed,
  type FieldError,
} from './problem.js';
import { setupRateLimit } from './rate-limit.js';
import { MAX_COVER_BYTES, registerCoverRoute } from './routes/covers.js';
import { ViewerTracker } from './viewers.js';
import { alwaysNotFound, defaultHandlers, pendingOperations } from './routes/index.js';

declare module 'fastify' {
  interface FastifyContextConfig {
    operationId?: string;
  }
}

export interface BuildOptions {
  logger?: FastifyServerOptions['logger'];
  /** Test hook: replaces the implementation of operations (used by the negative response test). */
  handlerOverrides?: Handlers;
}

export interface Backend {
  app: FastifyInstance;
  contract: Contract;
  /** operationIds whose response was validated successfully at least once (`CONTRACT_CHECK_RESPONSES=1`). */
  exercised: Set<string>;
}

const PROBLEM_TYPE = 'application/problem+json; charset=utf-8';
const MAX_JSON_BYTES = 1024 * 1024;

function sendProblem(reply: FastifyReply, err: ApiError): FastifyReply {
  return reply.code(err.status).type(PROBLEM_TYPE).send(JSON.stringify(err.toProblem()));
}

/**
 * Builds the Fastify application over injected dependencies. It does not open or close the
 * database or the mailer: the caller owns them.
 */
export async function buildApp(deps: Deps, options: BuildOptions = {}): Promise<Backend> {
  const { config } = deps;
  const contract = loadContract(config.openapiPath);
  const exercised = new Set<string>();
  const impls: Handlers = { ...defaultHandlers, ...options.handlerOverrides };

  const pending = new Set(pendingOperations);
  const missing = contract.operations.filter(
    (op) => !(op.operationId in impls) && !pending.has(op.operationId),
  );
  const extra = Object.keys(impls).filter(
    (id) => !contract.operations.some((op) => op.operationId === id),
  );
  const both = [...pending].filter((id) => id in impls);
  if (missing.length > 0 || extra.length > 0 || both.length > 0) {
    throw new Error(
      `Handlers and contract differ. Missing: [${missing.map((o) => o.operationId).join(', ')}] extra: [${extra.join(', ')}] implemented but pending: [${both.join(', ')}]`,
    );
  }

  const app = fastify({
    logger: options.logger ?? false,
    bodyLimit: MAX_JSON_BYTES,
    exposeHeadRoutes: false,
  });

  const background = new Set<Promise<void>>();
  let dummy: Promise<string> | null = null;
  const ctxApp: AppContext = {
    ...deps,
    log: app.log,
    viewers: new ViewerTracker(deps.clock),
    background(work, what) {
      const p = work().catch((err: unknown) => {
        app.log.error({ err }, `background work failed: ${what}`);
      });
      background.add(p);
      void p.finally(() => background.delete(p));
    },
    dummyHash() {
      dummy ??= hashPassword('not-a-real-password', config.scryptN);
      return dummy;
    },
  };

  // ---- body parsers: JSON (empty body allowed) and a catch-all that ignores other types ----
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    const text = body as string;
    if (text.trim() === '') {
      done(null, undefined);
      return;
    }
    try {
      done(null, JSON.parse(text));
    } catch {
      done(validationFailed([{ field: 'body', message: 'is not valid JSON' }]));
    }
  });
  app.addContentTypeParser('*', { parseAs: 'buffer' }, (_req, _body, done) => {
    done(null, undefined);
  });

  // Cover upload (BD15): `multipart/form-data`, one file of at most 5 MB.
  await app.register(multipart, { limits: { fileSize: MAX_COVER_BYTES, files: 1 } });

  // ---- errors ----
  app.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    if (err instanceof ApiError) return sendProblem(reply, err);
    const status = err.statusCode;
    if (status && status >= 400 && status < 500) {
      const detail =
        status === 413 ? 'The request body is too large.' : 'The request is malformed.';
      return sendProblem(reply, validationFailed([{ field: 'body', message: detail }], detail));
    }
    req.log.error({ err }, 'unhandled error');
    return reply
      .code(500)
      .type(PROBLEM_TYPE)
      .send(JSON.stringify(makeProblem(500, 'internal_error', 'Internal server error.')));
  });
  app.setNotFoundHandler((_req, reply) => sendProblem(reply, notFound('Route')));

  // ---- rate limit (BD13) ----
  const limiter = await setupRateLimit(app);
  const authLimit = limiter(config.rateLimitAuthPerMinute);
  const liveLimit = limiter(config.rateLimitLivePerMinute);

  // ---- response validation against the contract (BD6) ----
  const opsById = new Map(contract.operations.map((op) => [op.operationId, op]));
  if (config.contractCheckResponses) {
    app.addHook('onSend', (req, reply, payload, done) => {
      const operationId = req.routeOptions.config.operationId;
      const op = operationId ? opsById.get(operationId) : undefined;
      // 429 comes from the rate limiter and is declared on some operations only.
      if (!op || reply.statusCode === 500 || reply.statusCode === 429) {
        done(null, payload);
        return;
      }
      const failure = checkResponse(op, reply, payload);
      if (failure === null) {
        exercised.add(op.operationId);
        done(null, payload);
        return;
      }
      req.log.error(
        { operationId: op.operationId, status: reply.statusCode, mismatch: failure },
        'response does not match the API contract',
      );
      const problem = makeProblem(
        500,
        'internal_error',
        `The response of ${op.operationId} does not match the API contract.`,
      );
      reply.code(500).type(PROBLEM_TYPE).removeHeader('content-length');
      reply.removeHeader('set-cookie');
      done(null, JSON.stringify(problem));
    });
  }

  // ---- /v1 operations ----
  for (const op of contract.operations) {
    const impl = impls[op.operationId];
    if (!impl) continue;
    app.route({
      method: op.method,
      url: `${contract.basePath}${op.routePath}`,
      config: { operationId: op.operationId },
      onRequest: op.path.startsWith('/auth/')
        ? authLimit
        : op.operationId === 'listLiveChannels'
          ? liveLimit
          : undefined,
      handler: async (req, reply) => {
        const baseCtx = {
          app: ctxApp,
          req,
          body: (req.body ?? {}) as Record<string, unknown>,
          params: req.params as Record<string, string>,
          query: req.query as Record<string, unknown>,
        };
        let user: Ctx['user'] = null;
        let sessionHash: string | null = null;
        if (alwaysNotFound.has(op.operationId)) {
          await impl({ ...baseCtx, user, sessionHash });
        }
        if (op.secured || op.optionalAuth) {
          const session = await authenticate(deps.db, req);
          if (!session && op.secured) throw unauthenticated();
          if (session) ({ user, sessionHash } = session);
        }
        if (user && op.path.startsWith('/admin') && user.role !== 'operator') {
          throw new ApiError(403, 'forbidden', 'Operator access is required.');
        }
        if (user && op.path.startsWith('/me/channel')) {
          // As the mock: operators have no channel, unverified accounts cannot use it (before validation).
          if (user.role === 'operator') throw notFound('Channel');
          if (!user.email_verified) {
            throw new ApiError(403, 'email_not_verified', 'Verify your email address first.');
          }
        }
        validateRequest(op, req);
        const result = await impl({ ...baseCtx, user, sessionHash });
        reply.code(result.status);
        for (const [k, v] of Object.entries(result.headers ?? {})) reply.header(k, v);
        if (result.body === undefined) return reply.send();
        return reply.send(result.body);
      },
    });
  }

  registerCoverRoute(app, deps.db);

  app.addHook('onClose', async () => {
    await Promise.all([...background]);
  });

  return { app, contract, exercised };
}

function validateRequest(op: Operation, req: FastifyRequest): void {
  const errors: FieldError[] = [];
  for (const p of op.parameters) {
    const data = p.in === 'path' ? req.params : req.query;
    if (!p.validate(data)) errors.push(...toFieldErrors(p.validate.errors, p.in));
  }
  const body = op.body;
  if (body?.kind === 'json' && body.validate) {
    if (req.body === undefined) {
      if (body.required) errors.push({ field: 'body', message: 'is required' });
    } else if (!body.validate(req.body)) {
      errors.push(...toFieldErrors(body.validate.errors));
    }
  }
  if (errors.length > 0) throw validationFailed(errors);
}

/** Returns null when the response matches the contract, otherwise a description of the mismatch. */
function checkResponse(op: Operation, reply: FastifyReply, payload: unknown): unknown {
  const spec = op.responses.get(String(reply.statusCode));
  if (!spec) return `status ${reply.statusCode} is not declared`;
  const empty = payload === undefined || payload === null || payload === '';
  if (spec.content.size === 0) return empty ? null : 'the response must have no body';
  if (empty) return 'the response must have a body';
  const header = reply.getHeader('content-type');
  const mediaType = (typeof header === 'string' ? header : '').split(';')[0]?.trim() ?? '';
  const validate = spec.content.get(mediaType);
  if (!validate) return `content type ${mediaType || '(none)'} is not declared`;
  if (typeof payload !== 'string' && !Buffer.isBuffer(payload)) return 'unsupported payload type';
  let json: unknown;
  try {
    json = JSON.parse(payload.toString());
  } catch {
    return 'the body is not valid JSON';
  }
  return validate(json) ? null : validate.errors;
}
