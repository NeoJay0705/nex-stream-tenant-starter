import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/errors';
import { useChatReplay } from '../chat/useChatReplay';
import { formatClock } from '../lib/format';
import { MessageRow, MessageScroller } from './ChatParts';

/** Q14: the chat of the broadcast in time with the replay's playhead. */
export function ChatReplayPanel({
  chatReplayUrl,
  video,
  className = '',
}: {
  chatReplayUrl: string;
  video: HTMLVideoElement | null;
  className?: string;
}) {
  const { t } = useTranslation();
  const { messages, snapshot, retry } = useChatReplay(chatReplayUrl, video);
  const last = messages.at(-1);
  return (
    <section
      className={`panel flex min-h-0 flex-col overflow-hidden ${className}`}
      data-testid="chat-replay-panel"
      aria-labelledby="chat-replay-title"
    >
      <header className="border-b border-line px-4 py-3">
        <h2 id="chat-replay-title" className="text-lg">
          {t('chatReplayTitle')}
        </h2>
      </header>
      {snapshot.error ? (
        <div
          className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center text-sm"
          data-testid="chat-replay-error"
        >
          <p className="text-muted">{errorMessage(t, snapshot.error)}</p>
          <button type="button" className="btn btn-ghost" onClick={retry}>
            {t('commonRetry')}
          </button>
        </div>
      ) : (
        <MessageScroller
          label={t('chatListLabel')}
          testId="chat-replay-list"
          followKey={`${messages.length}:${last?.id ?? ''}`}
        >
          {messages.length === 0 && !snapshot.loading && (
            <p className="py-6 text-center text-sm text-muted" data-testid="chat-replay-empty">
              {t('chatReplayEmpty')}
            </p>
          )}
          {messages.map((m) => (
            <MessageRow key={m.id} message={m} time={formatClock(m.offset_ms / 1000)} />
          ))}
        </MessageScroller>
      )}
    </section>
  );
}
