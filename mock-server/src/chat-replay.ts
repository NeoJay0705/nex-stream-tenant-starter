import type { FastifyInstance } from 'fastify';
import { messageFrame, type ChatOptions } from './chat.js';
import type { ChatMessage, Domain } from './domain.js';
import { makeProblem, notFound, validationFailed, type FieldError } from './problem.js';

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 200;
const PROBLEM_TYPE = 'application/problem+json; charset=utf-8';

/** Parses an optional integer query parameter; `undefined` when absent, `null` when invalid. */
function intParam(value: unknown, min: number, max: number): number | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d{1,15}$/.test(value)) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

/**
 * One page of a chat replay (chat-protocol.md section 7). `from` is inclusive. A page ends only
 * after the last message that shares its final `offset_ms`, so it can be longer than `limit`.
 */
export function chatReplayPage(
  messages: ChatMessage[],
  from: number,
  limit: number,
): { messages: ChatMessage[]; next_from_ms: number | null } {
  const rest = messages
    .filter((m) => m.offsetMs >= from)
    .sort((a, b) => a.offsetMs - b.offsetMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (rest.length <= limit) return { messages: rest, next_from_ms: null };
  let end = limit;
  while (end < rest.length && rest[end]?.offsetMs === rest[end - 1]?.offsetMs) end++;
  const next = rest[end];
  return { messages: rest.slice(0, end), next_from_ms: next ? next.offsetMs : null };
}

/** `GET /chat/replays/{id}/messages?from_ms=&limit=`, outside `/v1` and outside the OpenAPI contract. */
export function registerChatReplay(app: FastifyInstance, domain: Domain, opts: ChatOptions): void {
  const { chatReplayResponse } = opts.validators;
  app.get<{ Params: { id: string }; Querystring: Record<string, unknown> }>(
    '/chat/replays/:id/messages',
    (req, reply) => {
      const errors: FieldError[] = [];
      const from = intParam(req.query.from_ms, 0, Number.MAX_SAFE_INTEGER);
      if (from === null) {
        errors.push({ field: 'from_ms', message: 'must be an integer >= 0' });
      }
      const limit = intParam(req.query.limit, 1, MAX_LIMIT);
      if (limit === null) {
        errors.push({ field: 'limit', message: `must be an integer from 1 to ${MAX_LIMIT}` });
      }
      if (errors.length > 0) throw validationFailed(errors);

      const r = domain.replay(req.params.id);
      const ch = r ? domain.channels.get(r.handle) : undefined;
      if (!r || r.state !== 'ready' || !ch || domain.effectiveDisabled(ch)) {
        throw notFound('Replay');
      }
      const page = chatReplayPage(
        domain.messages.get(r.broadcastId) ?? [],
        from ?? 0,
        limit ?? DEFAULT_LIMIT,
      );
      const built = { messages: page.messages.map(messageFrame), next_from_ms: page.next_from_ms };
      const body = opts.replayHook ? opts.replayHook(built) : built;
      if (!chatReplayResponse(body)) {
        req.log.error(
          { mismatch: chatReplayResponse.errors },
          'chat replay response does not match the chat protocol schema',
        );
        const problem = makeProblem(
          500,
          'internal_error',
          'The chat replay response does not match the chat protocol schema.',
        );
        return reply.code(500).type(PROBLEM_TYPE).send(JSON.stringify(problem));
      }
      return reply.type('application/json; charset=utf-8').send(JSON.stringify(body));
    },
  );
}
