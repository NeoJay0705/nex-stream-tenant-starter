import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { call } from '../api/errors';
import { CHAT_BANS_KEY, MY_REPLAYS_KEY } from '../api/queries';
import type { Me } from '../api/types';

/** Logs in with the cookie transport and loads the account. */
export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { email: string; password: string }) => {
      await call(api.POST('/auth/login', { body: { ...v, session_transport: 'cookie' } }));
      return call(api.GET('/me'));
    },
    onSuccess: (me: Me) => {
      qc.setQueryData(['me'], me);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => call(api.POST('/auth/logout')),
    onSettled: async () => {
      // Leave the (possibly guarded) page first, then drop the account: clearing it earlier
      // would bounce the guard to /login?next=… before the navigation to `/` lands.
      // Even when the session was already gone the user is a guest now.
      await navigate('/');
      qc.setQueryData(['me'], null);
      qc.removeQueries({ queryKey: ['myChannel'] });
      qc.removeQueries({ queryKey: MY_REPLAYS_KEY });
      qc.removeQueries({ queryKey: CHAT_BANS_KEY });
    },
  });
}

/** Only same-site absolute paths are valid redirect targets. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}
