import type { FastifyBaseLogger } from 'fastify';

export interface Loop {
  /** Stops scheduling and waits for the run in progress. */
  stop(): Promise<void>;
}

/**
 * Runs `run` every `intervalMs`, never overlapping itself (the next run is scheduled when the
 * previous one ends). An error that escapes `run` is logged and the loop goes on.
 */
export function startLoop(
  name: string,
  run: () => Promise<unknown>,
  intervalMs: number,
  log: Pick<FastifyBaseLogger, 'error'>,
): Loop {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let running: Promise<void> = Promise.resolve();

  const schedule = (): void => {
    if (stopped) return;
    timer = setTimeout(() => {
      running = run()
        .then(() => undefined)
        .catch((err: unknown) => log.error({ err }, `${name} failed`))
        .finally(schedule);
    }, intervalMs);
  };
  schedule();

  return {
    async stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      await running;
    },
  };
}
