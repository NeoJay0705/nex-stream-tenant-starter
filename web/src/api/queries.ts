import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import { ApiError, call } from './errors';
import type { CreatorChannel, Me, PublicChannel } from './types';

/** D8: polling interval of home and channel page. */
export const POLL_MS = 5000;

/** The signed-in account, or null for guests. */
export function useMe() {
  return useQuery<Me | null>({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await call(api.GET('/me'));
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
    retry: false,
  });
}

export function useLiveChannels() {
  return useQuery<PublicChannel[]>({
    queryKey: ['channels', 'live'],
    queryFn: async () => (await call(api.GET('/channels/live'))).data,
    refetchInterval: POLL_MS,
  });
}

export function useChannel(handle: string) {
  return useQuery<PublicChannel>({
    queryKey: ['channel', handle],
    queryFn: () => call(api.GET('/channels/{handle}', { params: { path: { handle } } })),
    refetchInterval: (q) =>
      q.state.error instanceof ApiError && q.state.error.status === 404 ? false : POLL_MS,
    retry: (count, e) => !(e instanceof ApiError && e.status === 404) && count < 2,
  });
}

/** The signed-in creator's own channel; polled like the other live views (D8). */
export function useMyChannel() {
  return useQuery<CreatorChannel>({
    queryKey: ['myChannel'],
    queryFn: () => call(api.GET('/me/channel')),
    refetchInterval: POLL_MS,
  });
}

export function fetchStreamKey(): Promise<string> {
  return call(api.GET('/me/channel/stream-key')).then((r) => r.stream_key);
}
