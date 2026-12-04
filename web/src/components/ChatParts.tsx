import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatMessage } from '../chat/protocol';

/** Closer to the bottom than this (px) counts as "at the bottom": new messages keep it there. */
const STICK_PX = 32;

/** Scrolling message list that follows new messages while the reader is at the bottom. */
export function MessageScroller({
  label,
  testId,
  followKey,
  children,
}: {
  label: string;
  testId: string;
  /** Changes when the list changes at its end (drives the auto-scroll). */
  followKey: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [followKey]);
  return (
    <div
      ref={ref}
      role="log"
      aria-label={label}
      aria-live="polite"
      data-testid={testId}
      className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-2"
      onScroll={() => {
        const el = ref.current;
        if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_PX;
      }}
    >
      {children}
    </div>
  );
}

/** One chat message. The text is rendered as plain text only: no HTML, no link detection (E11). */
export function MessageRow({
  message,
  time,
  actions,
  below,
}: {
  message: ChatMessage;
  /** Replay position label (chat replay only). */
  time?: string;
  /** Control at the right of the message (the owner's menu button). */
  actions?: ReactNode;
  /** Full-width content under the message (the owner's menu items). */
  below?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="py-1.5 text-sm leading-snug"
      data-testid="chat-message"
      data-id={message.id}
      data-user={message.user_id}
    >
      <div className="flex min-w-0 items-start gap-2">
        <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          {time && <span className="mr-2 font-mono text-xs text-faint tabular-nums">{time}</span>}
          <span className="font-semibold text-fg/90" data-testid="chat-message-author">
            {message.display_name}
          </span>
          {message.role === 'streamer' && (
            <span
              className="ml-1.5 rounded-full border border-accent-to/50 bg-accent-to/15 px-1.5 py-px align-middle text-[0.65rem] font-bold tracking-wide uppercase"
              data-testid="chat-badge-streamer"
            >
              {t('chatBadgeStreamer')}
            </span>
          )}
          <span className="text-muted">: </span>
          <span data-testid="chat-message-text">{message.text}</span>
        </p>
        {actions}
      </div>
      {below}
    </div>
  );
}
