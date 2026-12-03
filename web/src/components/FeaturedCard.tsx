import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { PublicChannel } from '../api/types';
import { Avatar, Cover } from './Cover';
import { HlsVideo } from './HlsVideo';
import { LiveBadge } from './LiveBadge';
import { ViewerCount } from './ViewerCount';
import { useChannelTitle } from './ChannelCard';
import { useState } from 'react';

/** The live channel with the most viewers: muted autoplay preview (no heartbeat, P12/D9). */
export function FeaturedCard({ channel }: { channel: PublicChannel }) {
  const { t } = useTranslation();
  const title = useChannelTitle()(channel);
  const [playing, setPlaying] = useState(false);
  const to = `/@${channel.handle}`;
  return (
    <section
      aria-label={t('homeFeatured')}
      data-testid="featured"
      data-handle={channel.handle}
      className="fade-in grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-10"
    >
      <Link
        to={to}
        tabIndex={-1}
        aria-hidden="true"
        className="card-lift group relative block aspect-video overflow-hidden rounded-xl border border-line bg-black"
      >
        <div className="absolute inset-0">
          <Cover
            handle={channel.handle}
            displayName={channel.display_name}
            coverUrl={channel.cover_url}
          />
        </div>
        {channel.playback_url && (
          <HlsVideo
            key={channel.playback_url}
            src={channel.playback_url}
            autoPlay="muted"
            label={t('homePreviewLabel', { name: channel.display_name })}
            onPlayingChange={setPlaying}
            testId="featured-video"
            className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${playing ? 'opacity-100' : 'opacity-0'}`}
          />
        )}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(to top, rgb(0 0 0 / 0.45), transparent 40%)' }}
        />
        <div className="absolute top-4 left-4">
          <LiveBadge status={channel.status === 'reconnecting' ? 'reconnecting' : 'live'} />
        </div>
      </Link>

      <div className="flex min-w-0 flex-col justify-center gap-5">
        <p className="text-gradient w-fit text-sm font-bold tracking-wide uppercase">
          {t('homeFeatured')}
        </p>
        <h1 className="text-3xl break-words sm:text-4xl" data-testid="featured-title">
          {title}
        </h1>
        <div className="flex min-w-0 items-center gap-3">
          <Avatar handle={channel.handle} displayName={channel.display_name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{channel.display_name}</p>
            <p className="truncate text-muted">@{channel.handle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ViewerCount count={channel.viewer_count} className="text-base text-muted" />
        </div>
        <div>
          <Link to={to} className="btn btn-primary btn-lg">
            {t('homeWatchNow')}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function FeaturedSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-10" aria-hidden>
      <div className="skeleton aspect-video rounded-xl" />
      <div className="flex flex-col justify-center gap-5">
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-10 w-4/5" />
        <div className="flex items-center gap-3">
          <div className="skeleton size-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-5 w-1/2" />
            <div className="skeleton h-4 w-1/3" />
          </div>
        </div>
        <div className="skeleton h-12 w-40 rounded-md" />
      </div>
    </div>
  );
}
