import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useChannel, useReplaysAndChat } from '../api/queries';
import { ApiError, errorMessage } from '../api/errors';
import { useHeartbeat } from '../api/heartbeat';
import type { PublicChannel } from '../api/types';
import { useChannelTitle } from '../components/ChannelCard';
import { ChatPanel } from '../components/ChatPanel';
import { Avatar, Cover } from '../components/Cover';
import { HlsVideo, type PlayerHandle } from '../components/HlsVideo';
import { LockIcon, SignalOffIcon, Spinner } from '../components/Icons';
import { LiveBadge } from '../components/LiveBadge';
import { ReplaysSection } from '../components/ReplaysSection';
import { RewindBar } from '../components/RewindBar';
import { ViewerCount } from '../components/ViewerCount';
import { Skeleton } from '../components/ui';
import { NotFound } from './NotFound';

/** `/:atHandle`: only `@handle` is a channel; anything else is not found. */
export function ChannelRoute() {
  const { atHandle = '' } = useParams();
  if (!atHandle.startsWith('@') || atHandle.length < 2) return <NotFound />;
  return <ChannelPage handle={atHandle.slice(1).toLowerCase()} />;
}

function ChannelPage({ handle }: { handle: string }) {
  const { t } = useTranslation();
  const q = useChannel(handle);

  if (q.error instanceof ApiError && q.error.status === 404) {
    return (
      <NotFound title={t('channelNotFoundTitle')} body={t('channelNotFoundBody', { handle })} />
    );
  }
  if (!q.data) {
    if (q.isError) {
      return (
        <div className="panel" data-testid="channel-error">
          <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
            <h2 className="text-2xl">{t('channelErrorTitle')}</h2>
            <p className="text-muted">{errorMessage(t, q.error)}</p>
            <button type="button" className="btn btn-ghost" onClick={() => void q.refetch()}>
              {t('commonRetry')}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-6" data-testid="channel-loading">
        <Skeleton className="aspect-video w-full rounded-xl" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      </div>
    );
  }
  return <ChannelView channel={q.data} />;
}

function Stage({ children, status }: { children: React.ReactNode; status: string }) {
  return (
    <div
      className="stage fade-in relative aspect-video max-h-[78vh] w-full overflow-hidden rounded-xl border border-line bg-black shadow-2xl shadow-black/50"
      data-testid="stage"
      data-status={status}
    >
      {children}
    </div>
  );
}

function Notice({
  icon,
  title,
  body,
  tone = 'default',
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  tone?: 'default' | 'warning';
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 p-6 text-center backdrop-blur-md">
      <span
        className={`flex size-14 items-center justify-center rounded-full border ${tone === 'warning' ? 'border-warning/40 text-warning' : 'border-line-strong text-muted'} bg-white/[0.04]`}
      >
        {icon}
      </span>
      <h2 className="text-xl break-words sm:text-2xl">{title}</h2>
      <p className="max-w-md text-sm break-words text-muted sm:text-base">{body}</p>
    </div>
  );
}

function ChannelView({ channel }: { channel: PublicChannel }) {
  const { t } = useTranslation();
  const title = useChannelTitle()(channel);
  const chatOn = useReplaysAndChat() === 'on';
  const [playing, setPlaying] = useState(false);
  const [player, setPlayer] = useState<PlayerHandle | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  // D9: heartbeats only while the channel page's player is actually playing.
  useHeartbeat(channel.handle, playing);

  if (channel.status === 'disabled') {
    return (
      <div className="mx-auto max-w-6xl">
        <Stage status="disabled">
          <div className="absolute inset-0 opacity-40 blur-2xl">
            <Cover handle={channel.handle} displayName={channel.display_name} coverUrl={null} />
          </div>
          <div data-testid="channel-unavailable" className="contents">
            <Notice
              icon={<LockIcon width={26} height={26} />}
              title={t('channelUnavailableTitle')}
              body={t('channelUnavailableBody')}
            />
          </div>
        </Stage>
        <Link to="/" className="btn btn-ghost mt-6">
          {t('commonBackHome')}
        </Link>
      </div>
    );
  }

  const playable = channel.status === 'live' || channel.status === 'reconnecting';
  const showVideo = playable && channel.playback_url !== null;
  // On a rewind channel the rewind bar is the only player UI (one seek bar): no native controls.
  const showRewind = showVideo && channel.rewind;

  return (
    <div
      className="mx-auto flex max-w-6xl flex-col gap-6"
      data-testid="channel-page"
      data-handle={channel.handle}
    >
      {/* Q10: the chat is right of the player from 1024 px, below the channel info otherwise. */}
      <div className={`grid min-w-0 gap-6 ${chatOn ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : ''}`}>
        <div className="flex min-w-0 flex-col gap-6">
          {/* The fullscreen target (the stage holds the rewind overlay, so it stays usable). */}
          <div ref={shellRef} className="player-shell flex min-w-0 flex-col">
            <Stage status={channel.status}>
              {showVideo ? (
                <HlsVideo
                  key={channel.playback_url}
                  src={channel.playback_url ?? ''}
                  autoPlay="sound-then-muted"
                  controls={!channel.rewind}
                  label={t('channelPlayerLabel')}
                  onPlayingChange={setPlaying}
                  rewind={channel.rewind}
                  onHandle={setPlayer}
                  testId="channel-video"
                  className="size-full bg-black object-contain"
                />
              ) : (
                <>
                  <div className="absolute inset-0 opacity-50 blur-xl saturate-50">
                    <Cover
                      handle={channel.handle}
                      displayName={channel.display_name}
                      coverUrl={channel.cover_url}
                    />
                  </div>
                  <Notice
                    icon={<SignalOffIcon width={26} height={26} />}
                    title={t('channelOfflineTitle', { name: channel.display_name })}
                    body={t('channelOfflineBody')}
                  />
                </>
              )}
              {channel.status === 'reconnecting' && (
                <div data-testid="channel-reconnecting" className="contents">
                  <Notice
                    tone="warning"
                    icon={<Spinner width={26} height={26} />}
                    title={t('channelReconnectingTitle')}
                    body={t('channelReconnectingBody')}
                  />
                </div>
              )}
              {/* E8: only for a recorded live stream; heartbeats keep running while rewound (Q7). */}
              {showRewind && <RewindBar handle={player} fullscreenTarget={shellRef} />}
            </Stage>
          </div>

          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar handle={channel.handle} displayName={channel.display_name} size="lg" />
              <div className="min-w-0">
                <h1 className="text-2xl break-words sm:text-3xl" data-testid="channel-title">
                  {title}
                </h1>
                <p className="mt-1 truncate text-muted">
                  <span data-testid="channel-display-name">{channel.display_name}</span> · @
                  {channel.handle}
                </p>
              </div>
            </div>
            <div
              className="flex shrink-0 items-center gap-4"
              data-testid="channel-status"
              data-status={channel.status}
            >
              <LiveBadge status={channel.status} />
              {playable && <ViewerCount count={channel.viewer_count} className="text-base" />}
            </div>
          </div>
        </div>
        {chatOn && (
          <div className="relative h-[30rem] min-w-0 lg:h-auto lg:min-h-[30rem]">
            <ChatPanel handle={channel.handle} className="absolute inset-0" />
          </div>
        )}
      </div>

      {chatOn && <ReplaysSection channel={channel} />}
    </div>
  );
}
