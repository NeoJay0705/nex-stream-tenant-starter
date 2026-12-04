import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { PublicChannel, Replay } from '../api/types';
import { useLanguage } from '../i18n/useLanguage';
import { formatClock, formatDate } from '../lib/format';
import { Cover } from './Cover';
import { useChannelTitle } from './ChannelCard';
import { PlayIcon } from './Icons';

/** Replay title snapshot; null → the localized default title (like channel cards). */
export function useReplayTitle() {
  const title = useChannelTitle();
  return (r: Pick<Replay, 'title' | 'display_name'>) => title(r);
}

/** R14: the channel's current cover (else the generated one), the title snapshot, date, duration. */
export function ReplayCard({
  replay,
  coverUrl,
}: {
  replay: Replay;
  coverUrl: PublicChannel['cover_url'];
}) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const title = useReplayTitle()(replay);
  const duration = formatClock(replay.duration_secs);
  return (
    <Link
      to={`/@${replay.handle}/replays/${replay.id}`}
      data-testid="replay-card"
      data-id={replay.id}
      className="card-lift group flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface"
    >
      <div className="relative aspect-video overflow-hidden">
        <Cover handle={replay.handle} displayName={replay.display_name} coverUrl={coverUrl} />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(to top, rgb(0 0 0 / 0.6), transparent 45%)' }}
        />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex size-12 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur">
            <PlayIcon width={22} height={22} />
          </span>
        </span>
        <span
          className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 font-mono text-xs font-semibold text-white tabular-nums backdrop-blur"
          data-testid="replay-duration"
          aria-label={t('replayDurationAria', { duration })}
        >
          {duration}
        </span>
      </div>
      <div className="min-w-0 p-4">
        <p className="truncate font-semibold" data-testid="replay-title">
          {title}
        </p>
        <p className="truncate text-sm text-muted" data-testid="replay-date">
          {formatDate(replay.started_at, locale)}
        </p>
      </div>
    </Link>
  );
}
