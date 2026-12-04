import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance, onRequestAsyncHookHandler } from 'fastify';
import { ApiError } from './problem.js';

/**
 * Registers `@fastify/rate-limit` (in memory, per client IP, BD13) without any global limit.
 * Each call of `limiter` makes one bucket that every route using it shares.
 */
export async function setupRateLimit(
  app: FastifyInstance,
): Promise<(perMinute: number) => onRequestAsyncHookHandler> {
  await app.register(rateLimit, {
    global: false,
    // `Retry-After` (seconds) is set by the plugin before this error is thrown.
    errorResponseBuilder: () =>
      new ApiError(429, 'rate_limited', 'Too many requests. Try again later.'),
  });
  return (perMinute) => app.rateLimit({ max: perMinute, timeWindow: 60_000 });
}
