import { type FastifyReply, type FastifyRequest, fastify } from 'fastify';
import type { FastifyInstance, FastifyServerOptions } from 'fastify';
import multipart from '@fastify/multipart';
import { loadContract, toFieldErrors, type Contract, type Operation } from './contract.js';
import { configFromEnv, type Config } from './config.js';
import { Domain, type User } from './domain.js';
import { handlers as defaultHandlers, type Ctx, type Handlers } from './handlers.js';
import { registerChat, type ChatOptions, type ChatService } from './chat.js';
import { registerChatReplay } from './chat-replay.js';
import { loadChatSchema } from './chat-schema.js';
import { registerDev } from './dev.js';
import { registerHls } from './hls.js';
import {
  ApiError,
  makeProblem,
  notFound,
  unauthenticated,
  validationFailed,
  type FieldError,
} from './problem.js';

declare module 'fastify' {
  interface FastifyContextConfig {
    operationId?: string;
  }
}

export interface BuildOptions {
  config?: Partial<Config>;
  logger?: FastifyServerOptions['logger'];
  /** Test hook: replaces the implementation of operations (used by the negative response test). */
  handlerOverrides?: Handlers;
  /** Test hooks: force invalid outgoing chat frames or chat replay responses. */
  chatHooks?: Pick<ChatOptions, 'frameHook' | 'replayHook'>;
}

export interface MockServer {
  app: FastifyInstance;
  domain: Domain;
  contract: Contract;
  chat: ChatService;
  /** operationIds whose response was validated successfully at least once. */
  exercised: Set<string>;
}

const PROBLEM_TYPE = 'application/problem+json; charset=utf-8';
const MAX_JSON_BYTES = 1024 * 1024;

function sendProblem(reply: FastifyReply, err: ApiError): FastifyReply {
  return reply.code(err.status).type(PROBLEM_TYPE).send(JSON.stringify(err.toProblem()));
}

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return undefined;
}

export async function buildApp(options: BuildOptions = {}): Promise<MockServer> {
  const config: Config = { ...configFromEnv(), ...options.config };
  const contract = loadContract(config.openapiPath);
  const domain = new Domain(config);
  const exercised = new Set<string>();
  const impls: Handlers = { ...defaultHandlers, ...options.handlerOverrides };

  const missing = contract.operations.filter((op) => !(op.operationId in impls));
  const extra = Object.keys(impls).filter(
    (id) => !contract.operations.some((op) => op.operationId === id),
  );
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `Handlers and contract differ. Missing: [${missing.map((o) => o.operationId).join(', ')}] extra: [${extra.join(', ')}]`,
    );
  }

  const app = fastify({
    logger: options.logger ?? false,
    bodyLimit: MAX_JSON_BYTES,
    exposeHeadRoutes: false,
  });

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
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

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

  // ---- response validation against the contract ----
  const opsById = new Map(contract.operations.map((op) => [op.operationId, op]));
  app.addHook('onSend', (req, reply, payload, done) => {
    const operationId = req.routeOptions.config.operationId;
    const op = operationId ? opsById.get(operationId) : undefined;
    if (!op || reply.statusCode === 500) {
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

  // ---- /v1 operations ----
  const authenticate = (req: FastifyRequest): { user: User; token: string } | null => {
    const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const cookie = readCookie(req.headers.cookie, 'sid');
    for (const token of [bearer, cookie]) {
      if (!token) continue;
      const user = domain.userForSession(token);
      if (user) return { user, token };
    }
    return null;
  };

  for (const op of contract.operations) {
    const impl = impls[op.operationId];
    if (!impl) continue;
    app.route({
      method: op.method,
      url: `${contract.basePath}${op.routePath}`,
      config: { operationId: op.operationId },
      handler: async (req, reply) => {
        let user: User | null = null;
        let token: string | null = null;
        if (op.secured || op.optionalAuth) {
          const session = authenticate(req);
          if (!session && op.secured) throw unauthenticated();
          if (session) ({ user, token } = session);
        }
        let channel = null;
        if (user && op.path.startsWith('/admin') && user.role !== 'operator') {
          throw new ApiError(403, 'forbidden', 'Operator access is required.');
        }
        if (user && op.path.startsWith('/me/channel')) {
          if (user.role === 'operator') throw notFound('Channel');
          if (!user.emailVerified) {
            throw new ApiError(403, 'email_not_verified', 'Verify your email address first.');
          }
          channel = domain.channelOf(user) ?? null;
          if (!channel) throw notFound('Channel');
        }
        validateRequest(op, req);
        const ctx: Ctx = {
          domain,
          req,
          body: (req.body ?? {}) as Record<string, unknown>,
          params: req.params as Record<string, string>,
          query: req.query as Record<string, unknown>,
          user,
          token,
          channel,
          cookieSecure: config.cookieSecure,
        };
        const result = await impl(ctx);
        reply.code(result.status);
        for (const [k, v] of Object.entries(result.headers ?? {})) reply.header(k, v);
        if (result.body === undefined) return reply.send();
        return reply.send(result.body);
      },
    });
  }

  // ---- covers, HLS and dev routes (outside the contract) ----
  app.get<{ Params: { id: string } }>('/media/covers/:id', async (req, reply) => {
    const cover = domain.covers.get(req.params.id);
    if (!cover) throw notFound('Cover');
    return reply
      .type(cover.mime)
      .header('cache-control', 'public, max-age=31536000, immutable')
      .header('x-content-type-options', 'nosniff')
      .send(cover.data);
  });
  registerHls(app, config.hlsDir, domain);
  registerDev(app, domain);
  const chatOptions: ChatOptions = {
    validators: loadChatSchema(config.chatSchemaPath),
    ...options.chatHooks,
  };
  const chat = await registerChat(app, domain, chatOptions);
  registerChatReplay(app, domain, chatOptions);

  app.addHook('onReady', () => {
    domain.startDrift();
  });
  app.addHook('onClose', () => {
    domain.stop();
  });

  return { app, domain, contract, chat, exercised };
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
