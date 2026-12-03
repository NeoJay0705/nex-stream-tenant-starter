import { useTranslation } from 'react-i18next';
import { useLiveChannels } from '../api/queries';
import { ChannelCard, ChannelCardSkeleton } from '../components/ChannelCard';
import { FeaturedCard, FeaturedSkeleton } from '../components/FeaturedCard';
import { RadioIcon, SignalOffIcon } from '../components/Icons';
import { EmptyState, Skeleton } from '../components/ui';

export function Home() {
  const { t } = useTranslation();
  const live = useLiveChannels();
  const channels = live.data;
  const [featured] = channels ?? [];

  if (!channels) {
    if (live.isError) {
      return (
        <div className="panel" data-testid="home-error">
          <EmptyState
            icon={<SignalOffIcon width={28} height={28} />}
            title={t('homeErrorTitle')}
            action={
              <button type="button" className="btn btn-ghost" onClick={() => void live.refetch()}>
                {t('commonRetry')}
              </button>
            }
          >
            {t('homeErrorBody')}
          </EmptyState>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-12" data-testid="home-loading">
        <FeaturedSkeleton />
        <div>
          <Skeleton className="mb-5 h-8 w-40" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <ChannelCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12 sm:gap-14">
      {featured && <FeaturedCard channel={featured} />}
      <section aria-labelledby="live-now">
        <div className="mb-5 flex items-baseline justify-between gap-3">
          <h2 id="live-now" className="text-2xl sm:text-3xl">
            {t('homeLiveNow')}
          </h2>
          {channels.length > 0 && (
            <span className="text-sm font-medium text-muted">
              {t('homeCount', { count: channels.length })}
            </span>
          )}
        </div>
        {channels.length === 0 ? (
          <div className="panel" data-testid="home-empty">
            <EmptyState icon={<RadioIcon width={28} height={28} />} title={t('homeEmptyTitle')}>
              {t('homeEmptyBody')}
            </EmptyState>
          </div>
        ) : (
          <div
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            data-testid="live-grid"
          >
            {channels.map((c) => (
              <ChannelCard key={c.handle} channel={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
