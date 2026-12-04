import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { ApiError, call, errorMessage } from '../../api/errors';
import { useReplaysAndChat } from '../../api/queries';
import type { Broadcast, CreatorChannel, Me } from '../../api/types';
import { LockIcon, SignalOffIcon, Spinner } from '../../components/Icons';
import { LiveBadge } from '../../components/LiveBadge';
import { Alert, Button, Modal } from '../../components/ui';
import { useLanguage } from '../../i18n/useLanguage';
import { CopyButton } from '../../components/CopyButton';
import {
  CreatorShell,
  formatDuration,
  MY_CHANNEL_KEY,
  REPLAY_TONE,
  ServerUrlRow,
  StreamKeyRow,
  useNow,
  WithChannel,
} from './parts';

function EndBroadcast() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const end = useMutation({
    mutationFn: () => call(api.POST('/me/channel/end-broadcast')),
    onSuccess: (channel) => {
      qc.setQueryData(MY_CHANNEL_KEY, channel);
      setOpen(false);
    },
    onError: (e) => {
      // Already ended elsewhere (409 not_live): just refresh.
      if (e instanceof ApiError && e.status === 409) {
        setOpen(false);
        void qc.invalidateQueries({ queryKey: MY_CHANNEL_KEY });
      }
    },
  });
  const close = () => {
    setOpen(false);
    end.reset();
  };
  return (
    <>
      <button
        type="button"
        className="btn btn-danger"
        data-testid="end-broadcast"
        onClick={() => setOpen(true)}
      >
        {t('creatorEndBroadcast')}
      </button>
      {open && (
        <Modal title={t('creatorEndTitle')} onClose={close}>
          <div className="flex flex-col gap-3 text-sm text-muted" data-testid="end-dialog">
            <p>{t('creatorEndBody')}</p>
            <p className="font-semibold text-fg">{t('creatorEndEncoder')}</p>
            {end.error && <Alert tone="error">{errorMessage(t, end.error)}</Alert>}
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" className="btn btn-ghost" onClick={close}>
              {t('commonCancel')}
            </button>
            <Button
              type="button"
              className="btn btn-danger"
              busy={end.isPending}
              data-testid="end-broadcast-confirm"
              onClick={() => end.mutate()}
            >
              {t('creatorEndBroadcast')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function StatusBanner({ channel }: { channel: CreatorChannel }) {
  const { t } = useTranslation();
  const { status } = channel;
  const running = status === 'live' || status === 'reconnecting';
  const now = useNow(running && channel.current_broadcast_started_at !== null);
  const started = channel.current_broadcast_started_at;
  const duration = started ? formatDuration(now - Date.parse(started)) : null;

  let visual: ReactNode;
  let title: string;
  let body: string;
  switch (status) {
    case 'preparing':
      visual = <Spinner width={22} height={22} className="text-accent-to" />;
      title = t('creatorStatusPreparingTitle');
      body = t('creatorStatusPreparingBody');
      break;
    case 'live':
      visual = <LiveBadge status="live" />;
      title = t('creatorStatusLiveTitle');
      body = t('creatorStatusLiveBody');
      break;
    case 'reconnecting':
      visual = <LiveBadge status="reconnecting" />;
      title = t('creatorStatusReconnectingTitle');
      body = t('creatorStatusReconnectingBody');
      break;
    case 'disabled':
      visual = <LockIcon width={22} height={22} className="text-danger" />;
      title = t('creatorStatusDisabledTitle');
      body = t('creatorStatusDisabledBody');
      break;
    default:
      visual = <SignalOffIcon width={22} height={22} className="text-muted" />;
      title = t('creatorStatusOfflineTitle');
      body = t('creatorStatusOfflineBody');
  }
  return (
    <section
      className={`panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 ${
        status === 'disabled' ? 'border-danger/40 bg-danger/5' : ''
      }`}
      data-testid="creator-status"
      data-status={status}
      aria-live="polite"
    >
      <div className="flex min-w-0 items-start gap-4">
        <span className="mt-0.5 flex h-8 shrink-0 items-center">{visual}</span>
        <div className="min-w-0">
          <h2 className="text-xl break-words" data-testid="creator-status-title">
            {title}
          </h2>
          <p className="mt-1 text-sm break-words text-muted">{body}</p>
          {running && duration && (
            <p
              className="mt-2 font-mono text-lg font-semibold tabular-nums"
              data-testid="live-duration"
              aria-label={t('creatorLiveFor', { duration })}
            >
              {duration}
            </p>
          )}
        </div>
      </div>
      {running && (
        <div className="shrink-0">
          <EndBroadcast />
        </div>
      )}
    </section>
  );
}

function ServerUrlChanged({ url }: { url: string }) {
  const { t } = useTranslation();
  return (
    <section
      className="flex flex-col gap-3 rounded-lg border-2 border-warning/60 bg-warning/10 p-5"
      data-testid="server-url-changed"
      role="status"
    >
      <h2 className="text-lg text-warning">{t('creatorUrlChangedTitle')}</h2>
      <p className="text-sm text-fg/90">{t('creatorUrlChangedBody')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <code
          className="min-w-0 flex-1 basis-56 rounded-md border border-warning/40 bg-bg/60 px-3.5 py-2.5 font-mono text-sm break-all"
          data-testid="server-url-changed-value"
        >
          {url}
        </code>
        <CopyButton getText={() => url} testId="server-url-changed-copy" />
      </div>
    </section>
  );
}

/** Q3: ready → the replay page; processing / failed → creator Replays; no replay → no link. */
function replayTarget(b: Broadcast, handle: string | null): string | null {
  if (!b.replay) return null;
  if (b.replay.state === 'ready') return handle ? `/@${handle}/replays/${b.replay.id}` : null;
  return '/creator/replays';
}

function BroadcastRow({ b, now, handle }: { b: Broadcast; now: number; handle: string | null }) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const start = Date.parse(b.started_at);
  const end = b.ended_at ? Date.parse(b.ended_at) : now;
  const label = {
    live: t('creatorBroadcastLive'),
    interrupted: t('creatorBroadcastInterrupted'),
    ended: t('creatorBroadcastEnded'),
  }[b.state];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    start,
  );
  // K1: without replays the rows stay, but nothing links to a replay.
  const replaysOn = useReplaysAndChat() === 'on';
  const to = replaysOn ? replayTarget(b, handle) : null;
  const replay = replaysOn ? b.replay : null;
  const content = (
    <>
      <span className="min-w-0 font-medium break-words">{date}</span>
      <span className="flex items-center gap-3 text-sm text-muted">
        <span className="font-mono tabular-nums" data-testid="recent-broadcast-duration">
          {formatDuration(end - start)}
        </span>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            b.state === 'ended' ? 'border-line-strong' : 'border-warning/50 text-warning'
          }`}
        >
          {label}
        </span>
        {replay && (
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${REPLAY_TONE[replay.state]}`}
            data-testid="recent-broadcast-replay"
            data-replay-state={replay.state}
          >
            {t(
              replay.state === 'ready'
                ? 'creatorRecentWatch'
                : replay.state === 'processing'
                  ? 'replayStateProcessing'
                  : 'replayStateFailed',
            )}
          </span>
        )}
      </span>
    </>
  );
  const row = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3';
  return (
    <li data-testid="recent-broadcast" data-state={b.state} data-replay={replay?.state ?? 'none'}>
      {to ? (
        <Link
          to={to}
          className={`${row} -mx-2 rounded-md px-2 hover:bg-white/[0.05]`}
          data-testid="recent-broadcast-link"
        >
          {content}
        </Link>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}

function RecentBroadcasts({ items, handle }: { items: Broadcast[]; handle: string | null }) {
  const { t } = useTranslation();
  const open = items.some((b) => b.ended_at === null);
  const now = useNow(open);
  return (
    <section className="panel p-5 sm:p-6" data-testid="recent-broadcasts">
      <h2 className="mb-2 text-xl">{t('creatorRecent')}</h2>
      {items.length === 0 ? (
        <p className="py-3 text-sm text-muted" data-testid="recent-empty">
          {t('creatorRecentEmpty')}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {items.slice(0, 10).map((b) => (
            <BroadcastRow key={b.started_at} b={b} now={now} handle={handle} />
          ))}
        </ul>
      )}
    </section>
  );
}

function DashboardBody({ channel, me }: { channel: CreatorChannel; me: Me }) {
  const { t } = useTranslation();
  const preparing = channel.status === 'preparing';
  return (
    <div className="flex flex-col gap-6">
      <StatusBanner channel={channel} />
      {!preparing && channel.server_url_changed && channel.server_url && (
        <ServerUrlChanged url={channel.server_url} />
      )}
      {!preparing && channel.server_url && (
        <section className="panel flex flex-col gap-5 p-5 sm:p-6" data-testid="connection">
          <div>
            <h2 className="text-xl">{t('creatorConnection')}</h2>
            <p className="mt-1.5 text-sm break-words text-muted">{t('creatorConnectionHelp')}</p>
          </div>
          <ServerUrlRow url={channel.server_url} />
          <StreamKeyRow label={t('creatorStreamKey')} resettable />
          <p className="text-sm break-words text-faint">{t('creatorStreamKeyPrivate')}</p>
        </section>
      )}
      <div className="flex flex-wrap gap-3">
        {!preparing && me.handle && (
          <Link to={`/@${me.handle}`} className="btn btn-primary" data-testid="preview-channel">
            {t('creatorPreview')}
          </Link>
        )}
        <Link to="/creator/settings" className="btn btn-ghost">
          {t('creatorNavSettings')}
        </Link>
        <Link to="/creator/guide" className="btn btn-ghost">
          {t('creatorNavGuide')}
        </Link>
      </div>
      <RecentBroadcasts items={channel.recent_broadcasts} handle={me.handle} />
    </div>
  );
}

export function Dashboard({ me }: { me: Me }) {
  const { t } = useTranslation();
  return (
    <CreatorShell title={t('creatorTitle')} subtitle={t('creatorSubtitle')} testId="creator-page">
      <WithChannel>{(channel) => <DashboardBody channel={channel} me={me} />}</WithChannel>
    </CreatorShell>
  );
}
