/** Injectable clock: all token expiry and heartbeat windows use it. */
export interface Clock {
  now(): number;
  advance(ms: number): void;
  reset(): void;
}

/** Real time plus an offset that `POST /dev/clock` can advance. */
export function createClock(): Clock {
  let offset = 0;
  return {
    now: () => Date.now() + offset,
    advance: (ms) => {
      offset += ms;
    },
    reset: () => {
      offset = 0;
    },
  };
}
