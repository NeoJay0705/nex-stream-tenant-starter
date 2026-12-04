/** A viewer counts while their last heartbeat is younger than this (contract, it1 D9). */
export const HEARTBEAT_WINDOW_MS = 35_000;

/**
 * Viewer counts in memory (BD14): per channel, `viewer_id` → last heartbeat time (injected clock).
 * One process only; a restart resets the counts for at most the window.
 */
export class ViewerTracker {
  private readonly seen = new Map<string, Map<string, number>>();
  private lastSweep: number;

  constructor(private readonly clock: () => number) {
    this.lastSweep = clock();
  }

  /** Records a heartbeat of `viewerId` on the channel `channelId`. */
  record(channelId: string, viewerId: string): void {
    const now = this.clock();
    this.sweep(now);
    let viewers = this.seen.get(channelId);
    if (!viewers) {
      viewers = new Map();
      this.seen.set(channelId, viewers);
    }
    viewers.set(viewerId, now);
  }

  /** Distinct viewers seen in the last 35 s (the caller decides whether the channel is live). */
  count(channelId: string): number {
    const viewers = this.seen.get(channelId);
    if (!viewers) return 0;
    const now = this.clock();
    let n = 0;
    for (const lastSeen of viewers.values()) {
      if (now - lastSeen < HEARTBEAT_WINDOW_MS) n += 1;
    }
    return n;
  }

  /** Drops expired entries (and empty channels) at most once per window, so memory stays bounded. */
  private sweep(now: number): void {
    if (now - this.lastSweep < HEARTBEAT_WINDOW_MS) return;
    this.lastSweep = now;
    for (const [channelId, viewers] of this.seen) {
      for (const [viewerId, lastSeen] of viewers) {
        if (now - lastSeen >= HEARTBEAT_WINDOW_MS) viewers.delete(viewerId);
      }
      if (viewers.size === 0) this.seen.delete(channelId);
    }
  }
}
