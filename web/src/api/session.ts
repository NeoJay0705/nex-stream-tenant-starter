import type { QueryClient } from '@tanstack/react-query';
import { CHAT_BANS_KEY, MY_REPLAYS_KEY } from './queries';

/** Drops the signed-in account and every session-scoped cache; guards then redirect to /login. */
export function clearSession(qc: QueryClient): void {
  qc.setQueryData(['me'], null);
  qc.removeQueries({ queryKey: ['myChannel'] });
  qc.removeQueries({ queryKey: ['streamKey'] });
  qc.removeQueries({ queryKey: MY_REPLAYS_KEY });
  qc.removeQueries({ queryKey: CHAT_BANS_KEY });
  qc.removeQueries({ queryKey: ['admin'] });
}
