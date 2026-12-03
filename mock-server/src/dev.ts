import type { FastifyInstance } from 'fastify';
import type { Domain, LiveState } from './domain.js';
import { ApiError, notFound } from './problem.js';
import { DEV_PAGE } from './dev-page.js';

const STATES: LiveState[] = ['live', 'reconnecting', 'offline'];

/** Dev-only routes, outside the contract (design D10). */
export function registerDev(app: FastifyInstance, domain: Domain): void {
  app.get('/dev', (_req, reply) => reply.type('text/html; charset=utf-8').send(DEV_PAGE));

  app.get('/dev/mailbox', () => domain.mailbox);

  app.get('/dev/channels', () =>
    [...domain.channels.values()]
      .sort((a, b) => (a.handle < b.handle ? -1 : 1))
      .map((ch) => ({
        handle: ch.handle,
        status: ch.preparing ? 'preparing' : domain.publicStatus(ch),
        viewer_count: domain.viewerCount(ch),
      })),
  );

  app.post<{ Params: { handle: string }; Body: { state?: unknown } }>(
    '/dev/channels/:handle/state',
    (req) => {
      const ch = domain.channels.get(req.params.handle.toLowerCase());
      if (!ch) throw notFound('Channel');
      const state = (req.body as { state?: unknown } | undefined)?.state;
      if (typeof state !== 'string' || !STATES.includes(state as LiveState)) {
        throw new ApiError(
          400,
          'validation_failed',
          'state must be live, reconnecting or offline.',
        );
      }
      domain.setLiveState(ch, state as LiveState);
      return { handle: ch.handle, status: domain.publicStatus(ch) };
    },
  );

  app.post('/dev/clock', (req) => {
    const secs = (req.body as { advance_secs?: unknown } | undefined)?.advance_secs;
    if (typeof secs !== 'number' || !Number.isFinite(secs) || secs < 0) {
      throw new ApiError(400, 'validation_failed', 'advance_secs must be a number >= 0.');
    }
    domain.config.clock.advance(secs * 1000);
    return { now: new Date(domain.now).toISOString() };
  });

  app.post('/dev/reset', () => {
    domain.reset();
    return { ok: true };
  });
}
