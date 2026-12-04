import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ChatReplayLoader, fetchChatReplayPage, visibleAt, type ReplaySnapshot } from './replay';
import type { ChatMessage } from './protocol';

const POLL_MS = 250;

/**
 * Chat replay following a video: messages with `offset_ms <= video.currentTime * 1000`, loaded in
 * pages ahead of the playhead and reloaded after a seek out of the loaded range.
 */
export function useChatReplay(
  chatReplayUrl: string,
  video: HTMLVideoElement | null,
): { messages: ChatMessage[]; snapshot: ReplaySnapshot; retry: () => void } {
  const loader = useMemo(
    () => new ChatReplayLoader((fromMs) => fetchChatReplayPage(chatReplayUrl, fromMs)),
    [chatReplayUrl],
  );
  const [positionMs, setPositionMs] = useState(0);

  useEffect(() => {
    const read = () => {
      const ms = Math.floor((video?.currentTime ?? 0) * 1000);
      setPositionMs((prev) => (prev === ms ? prev : ms));
      loader.update(ms);
    };
    read();
    const id = window.setInterval(read, POLL_MS);
    video?.addEventListener('seeking', read);
    video?.addEventListener('seeked', read);
    return () => {
      window.clearInterval(id);
      video?.removeEventListener('seeking', read);
      video?.removeEventListener('seeked', read);
    };
  }, [loader, video]);

  const snapshot = useSyncExternalStore(loader.subscribe, loader.getSnapshot);
  const messages = useMemo(
    () => visibleAt(snapshot.messages, positionMs),
    [snapshot.messages, positionMs],
  );
  return { messages, snapshot, retry: () => loader.retry() };
}
