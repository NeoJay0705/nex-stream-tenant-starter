import { useEffect, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { call, errorMessage } from '../../api/errors';
import { fetchStreamKey, useMyChannel, useReplaysAndChat } from '../../api/queries';
import type { CreatorChannel, ReplayState } from '../../api/types';
import { CopyButton } from '../../components/CopyButton';
import { Alert, Button, Modal, Skeleton } from '../../components/ui';

export const MY_CHANNEL_KEY = ['myChannel'] as const;
const STREAM_KEY = ['streamKey'] as const;
const MASK = '••••••••••••••••••••';

/** Badge tones of the replay states (dashboard rows and the Replays screen). */
export const REPLAY_TONE: Record<ReplayState, string> = {
  ready: 'border-success/50 text-success',
  processing: 'border-warning/50 text-warning',
  failed: 'border-danger/50 text-danger',
};

/** Re-renders every second while `active` (live duration). */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0); // refresh a value that went stale while inactive
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [active]);
  return now;
}

/** `H:MM:SS` with at least two hour digits; negative spans (clock skew) show as zero. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** Shell of the three creator pages: heading and a tab-like sub navigation. */
export function CreatorShell({
  title,
  subtitle,
  testId,
  children,
}: {
  title: string;
  subtitle: string;
  testId: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const replaysOn = useReplaysAndChat() === 'on';
  const tab = ({ isActive }: { isActive: boolean }) =>
    `btn shrink-0 border ${
      isActive
        ? 'border-accent-to bg-accent-to/15 text-fg'
        : 'border-line-strong text-muted hover:text-fg'
    }`;
  return (
    <div className="fade-in mx-auto flex w-full max-w-3xl flex-col gap-6" data-testid={testId}>
      <header>
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        <p className="mt-2 text-muted">{subtitle}</p>
      </header>
      <nav aria-label={t('creatorNavAria')} className="flex flex-wrap gap-2">
        <NavLink to="/creator" end className={tab} data-testid="creator-nav-dashboard">
          {t('creatorNavDashboard')}
        </NavLink>
        <NavLink to="/creator/settings" className={tab} data-testid="creator-nav-settings">
          {t('creatorNavSettings')}
        </NavLink>
        {replaysOn && (
          <NavLink to="/creator/replays" className={tab} data-testid="creator-nav-replays">
            {t('creatorNavReplays')}
          </NavLink>
        )}
        <NavLink to="/creator/guide" className={tab} data-testid="creator-nav-guide">
          {t('creatorNavGuide')}
        </NavLink>
      </nav>
      {children}
    </div>
  );
}

/** Placeholder of a list that is loading (same look as the Replays screen's own). */
export function LoadingBlock() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true" data-testid="creator-loading">
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}

/** Loads (and polls) the own channel; renders loading and error states around `children`. */
export function WithChannel({ children }: { children: (channel: CreatorChannel) => ReactNode }) {
  const { t } = useTranslation();
  const q = useMyChannel();
  if (q.data) return <>{children(q.data)}</>;
  if (q.isError) {
    return (
      <div className="panel flex flex-col items-center gap-4 px-6 py-12 text-center">
        <h2 className="text-2xl">{t('creatorLoadErrorTitle')}</h2>
        <p className="text-muted">{errorMessage(t, q.error)}</p>
        <button type="button" className="btn btn-ghost" onClick={() => void q.refetch()}>
          {t('commonRetry')}
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4" aria-hidden="true" data-testid="creator-loading">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-44 w-full" />
    </div>
  );
}

function Row({
  label,
  value,
  testId,
  extra,
  children,
}: {
  label: string;
  value: string;
  testId: string;
  extra?: Record<string, string>;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5" data-testid={testId} {...extra}>
      <span className="text-sm font-semibold text-fg/90">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        <code
          className="min-h-11 min-w-0 flex-1 basis-56 rounded-md border border-line-strong bg-bg/60 px-3.5 py-2.5 font-mono text-sm break-all"
          data-testid={`${testId}-value`}
        >
          {value}
        </code>
        {children}
      </div>
    </div>
  );
}

export function ServerUrlRow({ url, label }: { url: string; label?: string }) {
  const { t } = useTranslation();
  return (
    <Row label={label ?? t('creatorServerUrl')} value={url} testId="server-url">
      <CopyButton getText={() => url} testId="server-url-copy" />
    </Row>
  );
}

/**
 * Stream key, hidden by default. The key is fetched only when shown or copied; `prefix` builds
 * the single-URL form some apps want (`<Server URL>/<key>`). Reset (dashboard only) asks first.
 */
export function StreamKeyRow({
  label,
  prefix = '',
  resettable = false,
  testId = 'stream-key',
}: {
  label: string;
  prefix?: string;
  resettable?: boolean;
  testId?: string;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [shown, setShown] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const key = useQuery({
    queryKey: STREAM_KEY,
    queryFn: fetchStreamKey,
    enabled: shown,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const reset = useMutation({
    mutationFn: () => call(api.POST('/me/channel/stream-key/reset')),
    onSuccess: (res) => {
      qc.setQueryData(STREAM_KEY, res.stream_key);
      setShown(true);
      setConfirm(false);
    },
  });

  const visible = shown && key.data !== undefined;
  const value = visible ? prefix + (key.data ?? '') : prefix + MASK;
  const copy = async () => {
    const k =
      key.data ??
      (await qc.fetchQuery({
        queryKey: STREAM_KEY,
        queryFn: fetchStreamKey,
        staleTime: 0,
        gcTime: 0,
      }));
    return prefix + k;
  };

  return (
    <div className="flex flex-col gap-2">
      <Row label={label} value={value} testId={testId} extra={{ 'data-shown': String(visible) }}>
        <button
          type="button"
          className="btn btn-ghost"
          aria-pressed={shown}
          data-testid={`${testId}-toggle`}
          onClick={() => setShown((s) => !s)}
        >
          {shown ? t('commonHide') : t('commonShow')}
        </button>
        <CopyButton getText={copy} testId={`${testId}-copy`} />
        {resettable && (
          <button
            type="button"
            className="btn btn-danger"
            data-testid={`${testId}-reset`}
            onClick={() => setConfirm(true)}
          >
            {t('creatorReset')}
          </button>
        )}
      </Row>
      {key.error && <Alert tone="error">{errorMessage(t, key.error)}</Alert>}
      {confirm && (
        <Modal
          title={t('creatorResetTitle')}
          onClose={() => {
            setConfirm(false);
            reset.reset();
          }}
        >
          <p className="text-sm text-muted">{t('creatorResetBody')}</p>
          {reset.error && (
            <div className="mt-3">
              <Alert tone="error">{errorMessage(t, reset.error)}</Alert>
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setConfirm(false);
                reset.reset();
              }}
            >
              {t('commonCancel')}
            </button>
            <Button
              type="button"
              className="btn btn-danger"
              busy={reset.isPending}
              data-testid="stream-key-reset-confirm"
              onClick={() => reset.mutate()}
            >
              {t('creatorResetConfirm')}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
