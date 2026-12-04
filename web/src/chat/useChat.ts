import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { api } from '../api/client';
import { ApiError, call } from '../api/errors';
import { ChatClient, type ChatState, type SocketLike } from './client';
import { apiOrigin } from './url';

/**
 * The chat connection of a channel for the current identity. `identity` changes when the user logs in
 * or out or gets verified: the connection is then replaced (the chat server decides what the new
 * token may do).
 */
export function useChat(
  handle: string,
  identity: string,
): { client: ChatClient; state: ChatState } {
  const client = useMemo(() => {
    void identity; // part of the key: a new identity needs a new token and socket
    return new ChatClient({
      fetchToken: () =>
        call(api.POST('/channels/{handle}/chat-token', { params: { path: { handle } } })),
      isUnavailable: (e) => e instanceof ApiError && e.status === 404,
      createSocket: (url) => new WebSocket(url) as unknown as SocketLike,
      origin: apiOrigin(),
    });
  }, [handle, identity]);
  useEffect(() => {
    client.start();
    return () => client.stop();
  }, [client]);
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot);
  return { client, state };
}
