import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SEARCH_MIN, useSearch } from '../api/queries';
import { errorMessage } from '../api/errors';
import { ChannelCard, ChannelCardSkeleton } from '../components/ChannelCard';
import { SearchIcon, SignalOffIcon } from '../components/Icons';
import { EmptyState } from '../components/ui';

/** `/search?q=`: channel results (live first, then offline); under 2 characters nothing is requested. */
export function Search() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const text = (params.get('q') ?? '').trim();
  const tooShort = [...text].length < SEARCH_MIN;
  const q = useSearch(text);
  const results = q.data;

  let body;
  if (tooShort) {
    body = (
      <div className="panel" data-testid="search-hint">
        <EmptyState icon={<SearchIcon width={28} height={28} />} title={t('searchHintTitle')}>
          {t('searchHint', { min: SEARCH_MIN })}
        </EmptyState>
      </div>
    );
  } else if (!results) {
    body = q.isError ? (
      <div className="panel" data-testid="search-error">
        <EmptyState
          icon={<SignalOffIcon width={28} height={28} />}
          title={t('searchErrorTitle')}
          action={
            <button type="button" className="btn btn-ghost" onClick={() => void q.refetch()}>
              {t('commonRetry')}
            </button>
          }
        >
          {errorMessage(t, q.error)}
        </EmptyState>
      </div>
    ) : (
      <div
        className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        data-testid="search-loading"
      >
        {[0, 1, 2, 3].map((i) => (
          <ChannelCardSkeleton key={i} />
        ))}
      </div>
    );
  } else if (results.length === 0) {
    body = (
      <div className="panel" data-testid="search-empty">
        <EmptyState icon={<SearchIcon width={28} height={28} />} title={t('searchEmptyTitle')}>
          {t('searchEmptyBody', { q: text })}
        </EmptyState>
      </div>
    );
  } else {
    body = (
      <div
        className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        data-testid="search-results"
      >
        {results.map((c) => (
          <ChannelCard key={c.handle} channel={c} />
        ))}
      </div>
    );
  }

  return (
    <section className="fade-in flex flex-col gap-6" data-testid="search-page">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1 className="min-w-0 text-2xl break-words sm:text-3xl">
          {tooShort ? t('searchTitle') : t('searchResultsFor', { q: text })}
        </h1>
        {results && results.length > 0 && (
          <span className="text-sm font-medium text-muted" data-testid="search-count">
            {t('searchCount', { count: results.length })}
          </span>
        )}
      </div>
      {body}
    </section>
  );
}
