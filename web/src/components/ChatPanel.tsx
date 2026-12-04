import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { call, errorMessage } from '../api/errors';
import { useMe } from '../api/queries';
import type { ChatClient, ChatNotice, ChatState } from '../chat/client';
import { codePointLength, MAX_CODE_POINTS, type ChatMessage } from '../chat/protocol';
import { useChat } from '../chat/useChat';
import { Alert, Button, Modal } from './ui';
import { MessageRow, MessageScroller } from './ChatParts';

/** Live chat of a channel (Q9–Q13): message list, composer, owner moderation. */
export function ChatPanel({ handle, className = '' }: { handle: string; className?: string }) {
  const { t } = useTranslation();
  const me = useMe().data ?? null;
  const identity = me ? `${me.id}:${me.email_verified ? 'v' : 'u'}` : 'guest';
  const { client, state } = useChat(handle, identity);
  const isOwner = me?.handle != null && me.handle.toLowerCase() === handle.toLowerCase();

  const [menuId, setMenuId] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<ChatMessage | null>(null);
  const [modNotice, setModNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const del = useMutation({
    mutationFn: (m: ChatMessage) =>
      call(api.DELETE('/me/channel/chat/messages/{id}', { params: { path: { id: m.id } } })),
    onSuccess: (_d, m) => {
      client.removeMessage(m.id);
      setModNotice(null);
    },
    onError: (e) => setModNotice({ tone: 'error', text: errorMessage(t, e) }),
  });

  const last = state.messages.at(-1);
  const connecting = state.status === 'connecting' || state.status === 'reconnecting';

  return (
    <section
      className={`panel flex min-h-0 flex-col overflow-hidden ${className}`}
      data-testid="chat-panel"
      data-status={state.status}
      data-room={state.room ?? ''}
      aria-labelledby="chat-title"
    >
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 id="chat-title" className="text-lg">
          {t('chatTitle')}
        </h2>
        {connecting && (
          <span className="text-xs text-muted" role="status" data-testid="chat-connection">
            {state.status === 'reconnecting' ? t('chatReconnecting') : t('chatConnecting')}
          </span>
        )}
      </header>

      {modNotice && (
        <div className="px-3 pt-3" data-testid="chat-mod-notice">
          <Alert tone={modNotice.tone}>{modNotice.text}</Alert>
        </div>
      )}

      <MessageScroller
        label={t('chatListLabel')}
        testId="chat-list"
        followKey={`${state.messages.length}:${last?.id ?? ''}`}
      >
        {state.messages.length === 0 && state.status === 'open' && (
          <p className="py-6 text-center text-sm text-muted" data-testid="chat-empty">
            {t('chatEmpty')}
          </p>
        )}
        {state.messages.map((m) => {
          const moderate = isOwner;
          // The owner may delete their own messages, but banning yourself is invalid.
          const own = m.user_id === me?.id;
          const open = menuId === m.id;
          return (
            <MessageRow
              key={m.id}
              message={m}
              actions={
                moderate ? (
                  <ModMenuButton
                    message={m}
                    open={open}
                    onToggle={() => setMenuId(open ? null : m.id)}
                  />
                ) : null
              }
              below={
                moderate && open ? (
                  <ModMenuItems
                    onDelete={() => {
                      setMenuId(null);
                      del.mutate(m);
                    }}
                    onBan={
                      own
                        ? undefined
                        : () => {
                            setMenuId(null);
                            setBanTarget(m);
                          }
                    }
                  />
                ) : null
              }
            />
          );
        })}
      </MessageScroller>

      <Footer
        handle={handle}
        client={client}
        state={state}
        key={identity /* a new identity starts with a clean composer */}
      />

      {banTarget && (
        <BanDialog
          message={banTarget}
          onClose={() => setBanTarget(null)}
          onDone={(text) => {
            setBanTarget(null);
            setModNotice({ tone: 'success', text });
          }}
        />
      )}
    </section>
  );
}

function ModMenuButton({
  message,
  open,
  onToggle,
}: {
  message: ChatMessage;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-white/10 hover:text-fg"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={t('chatModMenu', { name: message.display_name })}
      data-testid="chat-message-menu"
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) onToggle();
      }}
    >
      <span aria-hidden="true">⋯</span>
    </button>
  );
}

function ModMenuItems({ onDelete, onBan }: { onDelete: () => void; onBan?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="menu"
      className="mt-1 flex w-fit max-w-full flex-col overflow-hidden rounded-md border border-line-strong bg-raised text-sm"
      data-testid="chat-message-menu-items"
    >
      <button
        type="button"
        role="menuitem"
        className="px-3 py-1.5 text-left hover:bg-white/10"
        data-testid="chat-delete"
        onClick={onDelete}
      >
        {t('chatModDelete')}
      </button>
      {onBan && (
        <button
          type="button"
          role="menuitem"
          className="px-3 py-1.5 text-left text-danger hover:bg-danger/10"
          data-testid="chat-ban"
          onClick={onBan}
        >
          {t('chatModBan')}
        </button>
      )}
    </div>
  );
}

function BanDialog({
  message,
  onClose,
  onDone,
}: {
  message: ChatMessage;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const ban = useMutation({
    mutationFn: () =>
      call(
        api.PUT('/me/channel/chat/bans/{user_id}', {
          params: { path: { user_id: message.user_id } },
        }),
      ),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['chatBans'] });
      onDone(t('chatBanned', { name: message.display_name }));
    },
  });
  return (
    <Modal title={t('chatBanTitle', { name: message.display_name })} onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm text-muted" data-testid="chat-ban-dialog">
        <p>{t('chatBanBody')}</p>
        {ban.error && <Alert tone="error">{errorMessage(t, ban.error)}</Alert>}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {t('commonCancel')}
        </button>
        <Button
          type="button"
          className="btn btn-danger"
          busy={ban.isPending}
          data-testid="chat-ban-confirm"
          onClick={() => ban.mutate()}
        >
          {t('chatBanConfirm')}
        </Button>
      </div>
    </Modal>
  );
}

const NOTICE_MS = 6000;

function noticeText(t: TFunction, n: ChatNotice): string {
  switch (n.code) {
    case 'rate_limited':
      return t('chatErrRateLimited');
    case 'too_long':
      return t('chatErrTooLong', { max: MAX_CODE_POINTS });
    case 'empty':
      return t('chatErrEmpty');
    case 'room_closed':
      return t('chatErrRoomClosed');
    case 'not_allowed':
      return t('chatErrNotAllowed');
  }
}

/** Notices, the state notes (login, verify, operator, banned, closed) and the composer. */
function Footer({
  handle,
  client,
  state,
}: {
  handle: string;
  client: ChatClient;
  state: ChatState;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const lastPost = useRef('');
  const notice = state.notice;

  // A rejected post gives its text back (rate limit: "Send again" resends it as it was).
  useEffect(() => {
    if (!notice) return;
    if (notice.code !== 'rate_limited') setText((cur) => (cur === '' ? lastPost.current : cur));
    const id = window.setTimeout(() => client.dismissNotice(), NOTICE_MS);
    return () => window.clearTimeout(id);
  }, [notice, client]);

  const count = codePointLength(text);
  const tooLong = count > MAX_CODE_POINTS;
  const closed = state.room === 'closed';
  const ready = state.status === 'open' && !closed && state.canPost;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready || tooLong || text.trim() === '') return;
    if (client.post(text)) {
      lastPost.current = text;
      setText('');
    }
  };

  let note: React.ReactNode = null;
  if (state.status === 'unavailable') {
    note = <Note testId="chat-unavailable-note">{t('chatUnavailable')}</Note>;
  } else if (closed) {
    note = <Note testId="chat-closed-note">{t('chatClosedNote')}</Note>;
  } else if (state.room !== null && !state.canPost) {
    switch (state.reason) {
      case 'login_required':
        note = (
          <Note testId="chat-login-prompt">
            <span>{t('chatLoginPrompt')} </span>
            <Link
              to={`/login?next=${encodeURIComponent(`/@${handle}`)}`}
              className="font-semibold text-fg underline"
              data-testid="chat-login-link"
            >
              {t('chatLoginAction')}
            </Link>
          </Note>
        );
        break;
      case 'email_not_verified':
        note = (
          <Note testId="chat-verify-prompt">
            <span>{t('chatVerifyPrompt')} </span>
            <Link
              to="/verify-email"
              className="font-semibold text-fg underline"
              data-testid="chat-verify-link"
            >
              {t('chatVerifyAction')}
            </Link>
          </Note>
        );
        break;
      case 'operator':
        note = <Note testId="chat-operator-note">{t('chatOperatorNote')}</Note>;
        break;
      case 'banned':
        note = <Note testId="chat-banned-note">{t('chatBannedNote')}</Note>;
        break;
    }
  }
  // The composer is there for everyone who may post (disabled on a closed room), not for readers.
  const showComposer = state.status !== 'unavailable' && (state.room === null || state.canPost);

  return (
    <footer className="flex flex-col gap-2 border-t border-line p-3">
      {notice && (
        <div
          role="status"
          data-testid="chat-notice"
          data-code={notice.code}
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-sm text-warning"
        >
          <span className="min-w-0 break-words">{noticeText(t, notice)}</span>
          {notice.code === 'rate_limited' && (
            <button
              type="button"
              className="font-semibold underline"
              data-testid="chat-retry"
              onClick={() => {
                client.post(lastPost.current);
              }}
            >
              {t('chatRetry')}
            </button>
          )}
        </div>
      )}
      {note}
      {showComposer && (
        <form onSubmit={submit} className="flex flex-col gap-1.5" noValidate>
          <div className="flex min-w-0 gap-2">
            <input
              className="input min-h-10 min-w-0 flex-1"
              value={text}
              disabled={!ready}
              placeholder={t('chatInputPlaceholder')}
              aria-label={t('chatInputLabel')}
              aria-invalid={tooLong || undefined}
              autoComplete="off"
              enterKeyHint="send"
              data-testid="chat-input"
              onChange={(e) => setText(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary shrink-0"
              disabled={!ready || tooLong || text.trim() === ''}
              data-testid="chat-send"
            >
              {t('chatSend')}
            </button>
          </div>
          <p
            className={`text-right text-xs tabular-nums ${tooLong ? 'text-danger' : 'text-faint'}`}
            data-testid="chat-counter"
            aria-label={t('chatCounterAria', { count, max: MAX_CODE_POINTS })}
          >
            {count}/{MAX_CODE_POINTS}
          </p>
        </form>
      )}
    </footer>
  );
}

function Note({ testId, children }: { testId: string; children: React.ReactNode }) {
  return (
    <p
      className="rounded-md border border-line-strong bg-white/[0.04] px-3 py-2 text-sm break-words text-muted"
      data-testid={testId}
    >
      {children}
    </p>
  );
}
