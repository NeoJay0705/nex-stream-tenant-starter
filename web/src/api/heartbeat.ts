import { useEffect } from 'react';
import { api } from './client';
import { getViewerId } from '../lib/viewerId';

export const HEARTBEAT_MS = 15_000;

/** D9: while `playing`, report a heartbeat now and every 15 s (channel page only). */
export function useHeartbeat(handle: string, playing: boolean): void {
  useEffect(() => {
    if (!playing) return;
    const send = () => {
      void api
        .POST('/channels/{handle}/heartbeat', {
          params: { path: { handle } },
          body: { viewer_id: getViewerId() },
        })
        .catch(() => undefined);
    };
    send();
    const timer = window.setInterval(send, HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, [handle, playing]);
}
