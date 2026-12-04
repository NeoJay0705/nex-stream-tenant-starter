import type { QueryClient } from '@tanstack/react-query';

/** Drops the signed-in account and every session-scoped cache; guards then redirect to /login. */
export function clearSession(qc: QueryClient): void {
  qc.setQueryData(['me'], null);
  qc.removeQueries({ queryKey: ['myChannel'] });
  qc.removeQueries({ queryKey: ['streamKey'] });
  qc.removeQueries({ queryKey: ['admin'] });
}
