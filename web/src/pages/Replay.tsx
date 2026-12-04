import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useReplay } from '../api/queries';
import { ApiError, errorMessage } from '../api/errors';
import type { Replay } from '../api/types';
import { Avatar } from '../components/Cover';
import { HlsVideo } from '../components/HlsVideo';
import { useReplayTitle } from '../components/ReplayCard';
import { Skeleton } from '../components/ui';
import { useLanguage } from '../i18n/useLanguage';
import { formatClock, formatDate } from '../lib/format';
import { NotFound } from './NotFound';

/** `/:atHandle/replays/:id`: only `@handle` paths are replays; anything else is not found. */
export function ReplayRoute() {
  const { atHandle = '', id = '' } = useParams();
  if (!atHandle.startsWith('@') || atHandle.length < 2 || id === '') return <NotFound />;
  return <ReplayPage handle={atHandle.slice(1).toLowerCase()} id={id} />;
}

function ReplayPage({ handle, id }: { handle: string; id: string }) {
  const { t } = useTranslation();
  const q = useReplay(id);

  const missing = q.error instanceof ApiError && q.error.status === 404;
  // The URL's handle must be the replay's channel; otherwise this is not that channel's replay.
  if (missing || (q.data && q.data.handle !== handle)) {
    return (
      <div data-testid="replay-not-found" className="contents">
        <NotFound title={t('replayNotFoundTitle')} body={t('replayNotFoundBody')} />
      </div>
    );
  }
  if (!q.data) {
    if (q.isError) {
      return (
        <div className="panel" data-testid="replay-error">
          <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
            <h2 className="text-2xl">{t('replayErrorTitle')}</h2>
            <p className="text-muted">{errorMessage(t, q.error)}</p>
            <button type="button" className="btn btn-ghost" onClick={() => void q.refetch()}>
              {t('commonRetry')}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-6" data-testid="replay-loading">
        <Skeleton className="aspect-video w-full rounded-xl" />
        <Skeleton className="h-8 w-2/3" />
      </div>
    );
  }
  return <ReplayView replay={q.data} />;
}

function ReplayView({ replay }: { replay: Replay }) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const title = useReplayTitle()(replay);

  return (
    <div
      className="mx-auto flex max-w-6xl flex-col gap-6"
      data-testid="replay-page"
      data-id={replay.id}
    >
      {/* T4: the chat replay panel goes beside the player (>= 1024 px) / below the info block. */}
      <div
        className="fade-in relative aspect-video max-h-[78vh] w-full overflow-hidden rounded-xl border border-line bg-black shadow-2xl shadow-black/50"
        data-testid="replay-stage"
      >
        {replay.playback_url && (
          // Replays are VOD with native controls; no heartbeat (heartbeats are live-only).
          <HlsVideo
            key={replay.playback_url}
            src={replay.playback_url}
            autoPlay="sound-then-muted"
            controls
            label={t('replayPlayerLabel')}
            testId="replay-video"
            className="size-full bg-black object-contain"
          />
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl break-words sm:text-3xl" data-testid="replay-page-title">
            {title}
          </h1>
          <p className="mt-1 text-muted">
            <span data-testid="replay-page-date">{formatDate(replay.started_at, locale)}</span>
            {' · '}
            <span
              className="font-mono tabular-nums"
              data-testid="replay-page-duration"
              aria-label={t('replayDurationAria', {
                duration: formatClock(replay.duration_secs),
              })}
            >
              {formatClock(replay.duration_secs)}
            </span>
          </p>
        </div>
        <Link
          to={`/@${replay.handle}`}
          data-testid="replay-channel-link"
          className="flex min-w-0 shrink-0 items-center gap-3 rounded-full border border-line-strong bg-white/[0.04] py-1.5 pr-4 pl-1.5 transition-colors hover:bg-white/10"
        >
          <Avatar handle={replay.handle} displayName={replay.display_name} size="md" />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{replay.display_name}</span>
            <span className="block truncate text-sm text-muted">@{replay.handle}</span>
          </span>
        </Link>
      </div>
    </div>
  );
}
