import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { PublicChannel } from '../api/types';
import { Avatar, Cover } from './Cover';
import { LiveBadge } from './LiveBadge';
import { ViewerCount } from './ViewerCount';

export function useChannelTitle() {
  const { t } = useTranslation();
  return (c: Pick<PublicChannel, 'title' | 'display_name'>) =>
    c.title && c.title.trim() !== '' ? c.title : t('homeDefaultTitle', { name: c.display_name });
}

export function ChannelCard({ channel }: { channel: PublicChannel }) {
  const title = useChannelTitle()(channel);
  // Search results also list offline channels: no viewer count, a calmer cover.
  const live = channel.status === 'live' || channel.status === 'reconnecting';
  return (
    <Link
      to={`/@${channel.handle}`}
      data-testid="channel-card"
      data-handle={channel.handle}
      data-status={channel.status}
      className="card-lift group flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface"
    >
      <div className="relative aspect-video overflow-hidden">
        <div className={`size-full ${live ? '' : 'opacity-70 saturate-50'}`}>
          <Cover
            handle={channel.handle}
            displayName={channel.display_name}
            coverUrl={channel.cover_url}
          />
        </div>
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(to top, rgb(0 0 0 / 0.6), transparent 45%)' }}
        />
        <div className="absolute top-3 left-3">
          <LiveBadge
            status={
              channel.status === 'reconnecting'
                ? 'reconnecting'
                : channel.status === 'live'
                  ? 'live'
                  : 'offline'
            }
          />
        </div>
        {live && (
          <div className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 text-white backdrop-blur">
            <ViewerCount count={channel.viewer_count} />
          </div>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-3 p-4">
        <Avatar handle={channel.handle} displayName={channel.display_name} />
        <div className="min-w-0">
          <p className="truncate font-semibold" data-testid="card-title">
            {title}
          </p>
          <p className="truncate text-sm text-muted">
            {channel.display_name} · @{channel.handle}
          </p>
        </div>
      </div>
    </Link>
  );
}

export function ChannelCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface" aria-hidden="true">
      <div className="skeleton aspect-video rounded-none" />
      <div className="flex items-center gap-3 p-4">
        <div className="skeleton size-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-3/4" />
          <div className="skeleton h-3 w-1/2" />
        </div>
      </div>
    </div>
  );
}
