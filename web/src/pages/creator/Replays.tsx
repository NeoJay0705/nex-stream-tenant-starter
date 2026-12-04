import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { call, errorMessage } from '../../api/errors';
import { MY_REPLAYS_KEY, useMyReplays } from '../../api/queries';
import type { Replay } from '../../api/types';
import { useReplayTitle } from '../../components/ReplayCard';
import { Alert, Button, Modal, Skeleton } from '../../components/ui';
import { useLanguage } from '../../i18n/useLanguage';
import { formatClock } from '../../lib/format';
import { CreatorShell, MY_CHANNEL_KEY, REPLAY_TONE } from './parts';

function DeleteDialog({ replay, onClose }: { replay: Replay; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () =>
      call(api.DELETE('/me/channel/replays/{id}', { params: { path: { id: replay.id } } })),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: MY_REPLAYS_KEY }),
        qc.invalidateQueries({ queryKey: MY_CHANNEL_KEY }),
        qc.invalidateQueries({ queryKey: ['replays', replay.handle] }),
      ]);
      qc.removeQueries({ queryKey: ['replay', replay.id] });
      onClose();
    },
  });
  return (
    <Modal title={t('creatorReplayDeleteTitle')} onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm text-muted" data-testid="replay-delete-dialog">
        <p>{t('creatorReplayDeleteBody')}</p>
        {del.error && <Alert tone="error">{errorMessage(t, del.error)}</Alert>}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {t('commonCancel')}
        </button>
        <Button
          type="button"
          className="btn btn-danger"
          busy={del.isPending}
          data-testid="replay-delete-confirm"
          onClick={() => del.mutate()}
        >
          {t('creatorReplayDeleteConfirm')}
        </Button>
      </div>
    </Modal>
  );
}

function ReplayRow({ replay, onDelete }: { replay: Replay; onDelete: () => void }) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const title = useReplayTitle()(replay);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    Date.parse(replay.started_at),
  );
  const label = {
    processing: t('replayStateProcessing'),
    ready: t('replayStateReady'),
    failed: t('replayStateFailed'),
  }[replay.state];
  return (
    <li
      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
      data-testid="my-replay"
      data-id={replay.id}
      data-state={replay.state}
    >
      <div className="min-w-0">
        <p className="font-medium break-words" data-testid="my-replay-title">
          {title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span>{date}</span>
          <span className="font-mono tabular-nums" data-testid="my-replay-duration">
            {formatClock(replay.duration_secs)}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${REPLAY_TONE[replay.state]}`}
            data-testid="my-replay-state"
          >
            {label}
          </span>
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {replay.state === 'ready' && (
          <Link
            to={`/@${replay.handle}/replays/${replay.id}`}
            className="btn btn-ghost"
            data-testid="my-replay-watch"
          >
            {t('replayWatch')}
          </Link>
        )}
        <button
          type="button"
          className="btn btn-danger"
          data-testid="my-replay-delete"
          onClick={onDelete}
        >
          {t('creatorReplayDelete')}
        </button>
      </div>
    </li>
  );
}

/** `/creator/replays` (R6): every replay of the channel with its state, delete, "load more". */
export function Replays() {
  const { t } = useTranslation();
  const q = useMyReplays();
  const [target, setTarget] = useState<Replay | null>(null);
  const replays = q.data;

  let body;
  if (!replays) {
    body = q.isError ? (
      <div className="panel flex flex-col items-center gap-4 px-6 py-12 text-center">
        <h2 className="text-2xl">{t('creatorReplaysErrorTitle')}</h2>
        <p className="text-muted">{errorMessage(t, q.error)}</p>
        <button type="button" className="btn btn-ghost" onClick={() => void q.refetch()}>
          {t('commonRetry')}
        </button>
      </div>
    ) : (
      <div className="flex flex-col gap-4" aria-hidden="true" data-testid="creator-loading">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  } else if (replays.length === 0) {
    body = (
      <p className="panel px-6 py-10 text-center text-muted" data-testid="my-replays-empty">
        {t('creatorReplaysEmpty')}
      </p>
    );
  } else {
    body = (
      <section className="panel p-5 sm:p-6" data-testid="my-replays">
        <ul className="divide-y divide-line">
          {replays.map((r) => (
            <ReplayRow key={r.id} replay={r} onDelete={() => setTarget(r)} />
          ))}
        </ul>
        {q.hasNextPage && (
          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              className="btn btn-ghost"
              busy={q.isFetchingNextPage}
              data-testid="my-replays-load-more"
              onClick={() => void q.fetchNextPage()}
            >
              {t('commonLoadMore')}
            </Button>
          </div>
        )}
      </section>
    );
  }

  return (
    <CreatorShell
      title={t('creatorReplaysTitle')}
      subtitle={t('creatorReplaysSubtitle')}
      testId="creator-replays-page"
    >
      {body}
      {target && <DeleteDialog replay={target} onClose={() => setTarget(null)} />}
    </CreatorShell>
  );
}
