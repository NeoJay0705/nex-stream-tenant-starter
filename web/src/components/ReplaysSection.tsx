import { useTranslation } from 'react-i18next';
import { useChannelReplays } from '../api/queries';
import { errorMessage } from '../api/errors';
import type { PublicChannel } from '../api/types';
import { Button, Skeleton } from './ui';
import { ReplayCard } from './ReplayCard';

const GRID = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

/** Q3 / R6: ready replays of the channel, newest first, with "load more" paging. */
export function ReplaysSection({ channel }: { channel: PublicChannel }) {
  const { t } = useTranslation();
  const q = useChannelReplays(channel.handle);
  const replays = q.data;
  return (
    <section aria-labelledby="replays-title" data-testid="replays-section">
      <h2 id="replays-title" className="mb-5 text-2xl">
        {t('replaysTitle')}
      </h2>
      {!replays ? (
        q.isError ? (
          <div className="panel flex flex-col items-center gap-3 px-6 py-10 text-center">
            <p className="text-muted">{errorMessage(t, q.error)}</p>
            <button type="button" className="btn btn-ghost" onClick={() => void q.refetch()}>
              {t('commonRetry')}
            </button>
          </div>
        ) : (
          <div className={GRID} aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="aspect-video w-full" />
            ))}
          </div>
        )
      ) : replays.length === 0 ? (
        <p className="panel px-6 py-8 text-center text-muted" data-testid="replays-empty">
          {t('replaysEmpty')}
        </p>
      ) : (
        <>
          <div className={GRID} data-testid="replays-grid">
            {replays.map((r) => (
              <ReplayCard key={r.id} replay={r} coverUrl={channel.cover_url} />
            ))}
          </div>
          {q.hasNextPage && (
            <div className="mt-6 flex justify-center">
              <Button
                type="button"
                className="btn btn-ghost"
                busy={q.isFetchingNextPage}
                data-testid="replays-load-more"
                onClick={() => void q.fetchNextPage()}
              >
                {t('commonLoadMore')}
              </Button>
            </div>
          )}
          {q.isFetchNextPageError && (
            <p className="mt-3 text-center text-sm text-danger" role="alert">
              {errorMessage(t, q.error)}
            </p>
          )}
        </>
      )}
    </section>
  );
}
