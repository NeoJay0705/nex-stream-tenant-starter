import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from './client';
import { ApiError, call } from './errors';
import type { CreatorChannel, Features, Me, PublicChannel, Replay } from './types';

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

/** K1: optional features of the deployment; fetched once per page load. */
export function useFeatures() {
  return useQuery<Features>({
    queryKey: ['features'],
    queryFn: () => call(api.GET('/features')),
    staleTime: Infinity,
    retry: false,
  });
}

/**
 * Replays, chat, chat moderation and chat replay: 'loading' until `/features` answers, then
 * 'on' only when it reports `replays_and_chat: true`; a failed request counts as 'off'.
 */
export function useReplaysAndChat(): 'loading' | 'on' | 'off' {
  const q = useFeatures();
  if (q.data) return q.data.replays_and_chat ? 'on' : 'off';
  return q.isError ? 'off' : 'loading';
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

/** Search needs at least this many characters after trimming (Q16); shorter input sends no request. */
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 50;

export function useSearch(q: string) {
  const text = q.trim();
  return useQuery<PublicChannel[]>({
    queryKey: ['search', text],
    queryFn: async () =>
      (await call(api.GET('/search/channels', { params: { query: { q: text } } }))).data,
    enabled: [...text].length >= SEARCH_MIN,
    retry: false,
  });
}

/** Ready replays of a channel, newest first, 20 per page ("load more"). */
export function useChannelReplays(handle: string) {
  return useInfiniteQuery({
    queryKey: ['replays', handle],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        api.GET('/channels/{handle}/replays', {
          params: { path: { handle }, query: pageParam ? { cursor: pageParam } : {} },
        }),
      ),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    select: (d) => d.pages.flatMap((p) => p.data),
  });
}

export function useReplay(id: string) {
  return useQuery<Replay>({
    queryKey: ['replay', id],
    queryFn: () => call(api.GET('/replays/{id}', { params: { path: { id } } })),
    retry: (count, e) => !(e instanceof ApiError && e.status === 404) && count < 2,
  });
}

/** The signed-in creator's replays in all states; polled so processing turns ready (D8). */
export function useMyReplays() {
  return useInfiniteQuery({
    queryKey: MY_REPLAYS_KEY,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        api.GET('/me/channel/replays', {
          params: { query: pageParam ? { cursor: pageParam } : {} },
        }),
      ),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    select: (d) => d.pages.flatMap((p) => p.data),
    refetchInterval: POLL_MS,
  });
}

export const MY_REPLAYS_KEY = ['myReplays'] as const;

export const CHAT_BANS_KEY = ['chatBans'] as const;

/** Users banned from the signed-in creator's chat room, newest ban first, 20 per page. */
export function useChatBans() {
  return useInfiniteQuery({
    queryKey: CHAT_BANS_KEY,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        api.GET('/me/channel/chat/bans', {
          params: { query: pageParam ? { cursor: pageParam } : {} },
        }),
      ),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    select: (d) => d.pages.flatMap((p) => p.data),
  });
}
