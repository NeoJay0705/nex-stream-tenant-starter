import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { call, errorMessage } from '../api/errors';
import { useMe } from '../api/queries';
import type { AdminUser } from '../api/types';
import { Avatar } from '../components/Cover';
import { CompassIcon } from '../components/Icons';
import { Alert, Button, EmptyState, Field, Modal, Skeleton } from '../components/ui';

type ActionKind = 'disable' | 'enable' | 'suspend' | 'unsuspend';

const userKey = (q: string) => ['admin', 'users', q] as const;

function runAction(kind: ActionKind, user: AdminUser): Promise<AdminUser> {
  const id = user.id;
  const handle = user.handle ?? '';
  switch (kind) {
    case 'suspend':
      return call(api.POST('/admin/users/{id}/suspend', { params: { path: { id } } }));
    case 'unsuspend':
      return call(api.POST('/admin/users/{id}/unsuspend', { params: { path: { id } } }));
    case 'disable':
      return call(api.POST('/admin/channels/{handle}/disable', { params: { path: { handle } } }));
    case 'enable':
      return call(api.POST('/admin/channels/{handle}/enable', { params: { path: { handle } } }));
  }
}

const TITLE_KEY: Record<ActionKind, string> = {
  disable: 'adminDisableTitle',
  enable: 'adminEnableTitle',
  suspend: 'adminSuspendTitle',
  unsuspend: 'adminUnsuspendTitle',
};
const BODY_KEY: Record<ActionKind, string> = {
  disable: 'adminDisableBody',
  enable: 'adminEnableBody',
  suspend: 'adminSuspendBody',
  unsuspend: 'adminUnsuspendBody',
};
const CONFIRM_KEY: Record<ActionKind, string> = {
  disable: 'adminDisableConfirm',
  enable: 'adminEnableConfirm',
  suspend: 'adminSuspendConfirm',
  unsuspend: 'adminUnsuspendConfirm',
};
const DONE_KEY: Record<ActionKind, string> = {
  disable: 'adminDoneDisabled',
  enable: 'adminDoneEnabled',
  suspend: 'adminDoneSuspended',
  unsuspend: 'adminDoneUnsuspended',
};

/** The effects shown in the confirm dialog (what the action does, and what it keeps). */
function effectKeys(kind: ActionKind, user: AdminUser): string[] {
  switch (kind) {
    case 'disable':
      return ['adminDisableEffectLive', 'adminDisableEffectBlock', 'adminDisableEffectKeep'];
    case 'enable':
      return ['adminEnableEffectManual', ...(user.suspended ? ['adminEnableEffectSuspended'] : [])];
    case 'suspend':
      return ['adminSuspendEffectSessions', 'adminSuspendEffectLogin', 'adminSuspendEffectChannel'];
    case 'unsuspend':
      return [
        'adminUnsuspendEffectNoSessions',
        ...(user.channel_disabled === null
          ? []
          : [
              user.channel_disabled
                ? 'adminUnsuspendEffectDisabled'
                : 'adminUnsuspendEffectChannel',
            ]),
      ];
  }
}

function ConfirmDialog({
  kind,
  user,
  onClose,
  onDone,
}: {
  kind: ActionKind;
  user: AdminUser;
  onClose: () => void;
  onDone: (updated: AdminUser) => void;
}) {
  const { t } = useTranslation();
  const run = useMutation({ mutationFn: () => runAction(kind, user), onSuccess: onDone });
  const name = user.display_name;
  return (
    <Modal title={t(TITLE_KEY[kind], { name })} onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm text-muted" data-testid="admin-dialog">
        <p>{t(BODY_KEY[kind])}</p>
        <ul className="list-disc space-y-1 pl-5" data-testid="admin-effects">
          {effectKeys(kind, user).map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
        {run.error && <Alert tone="error">{errorMessage(t, run.error)}</Alert>}
        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('commonCancel')}
          </button>
          <Button
            type="button"
            className={
              kind === 'enable' || kind === 'unsuspend' ? 'btn btn-primary' : 'btn btn-danger'
            }
            busy={run.isPending}
            data-testid="admin-confirm"
            onClick={() => run.mutate()}
          >
            {t(CONFIRM_KEY[kind])}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function Row({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs font-semibold tracking-wide text-faint uppercase">{label}</dt>
      <dd className="min-w-0 text-sm break-words text-fg" data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}

function UserCard({
  user,
  isSelf,
  onAction,
}: {
  user: AdminUser;
  isSelf: boolean;
  onAction: (kind: ActionKind, user: AdminUser) => void;
}) {
  const { t } = useTranslation();
  const hasChannel = user.channel_disabled !== null && user.handle !== null;
  const channelState =
    user.channel_disabled === null ? 'none' : user.channel_disabled ? 'disabled' : 'enabled';
  const yesNo = (v: boolean) => t(v ? 'adminYes' : 'adminNo');
  return (
    <article
      className="panel fade-in flex min-w-0 flex-col gap-5 p-5 sm:p-6"
      data-testid="admin-user"
      data-email={user.email}
      data-suspended={user.suspended}
      data-channel-state={channelState}
    >
      <header className="flex min-w-0 items-center gap-3">
        <Avatar handle={user.handle ?? user.display_name} displayName={user.display_name} />
        <div className="min-w-0">
          <h3 className="text-xl break-words" data-testid="admin-display-name">
            {user.display_name}
            {isSelf && (
              <span className="ml-2 text-sm font-medium text-muted">({t('adminYou')})</span>
            )}
          </h3>
          <p className="text-sm break-all text-muted">
            {user.handle ? `@${user.handle}` : t('adminNoHandle')}
          </p>
        </div>
      </header>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <Row label={t('adminFieldEmail')} testId="admin-email">
          <span className="break-all">{user.email}</span>
        </Row>
        <Row label={t('adminFieldHandle')} testId="admin-handle">
          {user.handle ?? t('adminNoHandle')}
        </Row>
        <Row label={t('adminFieldRole')} testId="admin-role">
          {t(user.role === 'operator' ? 'adminRoleOperator' : 'adminRoleUser')}
        </Row>
        <Row label={t('adminFieldVerified')} testId="admin-verified">
          {yesNo(user.email_verified)}
        </Row>
        <Row label={t('adminFieldSuspended')} testId="admin-suspended">
          <span className={user.suspended ? 'font-semibold text-danger' : ''}>
            {yesNo(user.suspended)}
          </span>
        </Row>
        <Row label={t('adminFieldChannel')} testId="admin-channel-state">
          <span className={channelState === 'disabled' ? 'font-semibold text-danger' : ''}>
            {t(
              channelState === 'none'
                ? 'adminChannelNone'
                : channelState === 'disabled'
                  ? 'adminChannelDisabled'
                  : 'adminChannelEnabled',
            )}
          </span>
          {hasChannel && user.suspended && (
            <span className="mt-0.5 block text-xs text-muted">
              {t('adminChannelSuspendedNote')}
            </span>
          )}
        </Row>
      </dl>

      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <h4 className="text-sm font-semibold text-muted">{t('adminActions')}</h4>
        <div className="flex flex-wrap gap-3">
          {hasChannel && user.handle && (
            <Link
              to={`/@${user.handle}`}
              className="btn btn-ghost"
              data-testid="admin-view-channel"
            >
              {t('adminViewChannel')}
            </Link>
          )}
          {hasChannel && (
            <button
              type="button"
              className={`btn ${user.channel_disabled ? 'btn-primary' : 'btn-danger'}`}
              data-testid={user.channel_disabled ? 'admin-enable-channel' : 'admin-disable-channel'}
              onClick={() => onAction(user.channel_disabled ? 'enable' : 'disable', user)}
            >
              {t(user.channel_disabled ? 'adminEnableChannel' : 'adminDisableChannel')}
            </button>
          )}
          {!isSelf && (
            <button
              type="button"
              className={`btn ${user.suspended ? 'btn-primary' : 'btn-danger'}`}
              data-testid={user.suspended ? 'admin-unsuspend' : 'admin-suspend'}
              onClick={() => onAction(user.suspended ? 'unsuspend' : 'suspend', user)}
            >
              {t(user.suspended ? 'adminUnsuspend' : 'adminSuspend')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function Admin() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const me = useMe().data;
  const [params, setParams] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const [text, setText] = useState(q);
  const [dialog, setDialog] = useState<{ kind: ActionKind; user: AdminUser } | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const results = useQuery<AdminUser[]>({
    queryKey: userKey(q),
    queryFn: async () => (await call(api.GET('/admin/users', { params: { query: { q } } }))).data,
    enabled: q !== '',
    // A fresh search shows the current state of the account.
    staleTime: 0,
    retry: false,
  });

  const search = (e: FormEvent) => {
    e.preventDefault();
    // A leading "@" is accepted; the API takes the bare handle.
    const next = text.trim().replace(/^@/, '').trim();
    setDone(null);
    if (next === '') return;
    if (next === q) void results.refetch();
    else setParams({ q: next });
  };

  const onDone = (kind: ActionKind, updated: AdminUser) => {
    qc.setQueryData<AdminUser[]>(userKey(q), (list) =>
      list?.map((u) => (u.id === updated.id ? updated : u)),
    );
    // Public views of that channel changed.
    void qc.invalidateQueries({ queryKey: ['channels'] });
    if (updated.handle) void qc.invalidateQueries({ queryKey: ['channel', updated.handle] });
    setDone(t(DONE_KEY[kind], { name: updated.display_name }));
    setDialog(null);
  };

  return (
    <div className="fade-in mx-auto flex w-full max-w-3xl flex-col gap-6" data-testid="admin-page">
      <header>
        <h1 className="text-3xl sm:text-4xl">{t('adminTitle')}</h1>
        <p className="mt-2 text-muted">{t('adminSubtitle')}</p>
      </header>

      <form
        className="panel flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:p-6"
        role="search"
        noValidate
        onSubmit={search}
        data-testid="admin-search"
      >
        <div className="min-w-0 flex-1">
          <Field
            label={t('adminSearchLabel')}
            hint={t('adminSearchHint')}
            name="q"
            data-testid="admin-q"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          className="btn btn-primary sm:mt-7"
          busy={results.isFetching && results.data === undefined}
          disabled={text.trim() === ''}
          data-testid="admin-search-button"
        >
          {t('adminSearchButton')}
        </Button>
      </form>

      {done && (
        <Alert tone="success" testId="admin-done">
          {done}
        </Alert>
      )}

      {q === '' ? (
        <EmptyState
          testId="admin-idle"
          icon={<CompassIcon width={28} height={28} />}
          title={t('adminTitle')}
        >
          {t('adminIdle')}
        </EmptyState>
      ) : results.isPending ? (
        <div
          className="flex flex-col gap-3"
          aria-label={t('adminSearching')}
          data-testid="admin-loading"
        >
          <Skeleton className="h-56 w-full" />
        </div>
      ) : results.isError ? (
        <Alert tone="error" testId="admin-error">
          {errorMessage(t, results.error)}
        </Alert>
      ) : results.data.length === 0 ? (
        <EmptyState
          testId="admin-empty"
          icon={<CompassIcon width={28} height={28} />}
          title={t('adminNoResultsTitle')}
        >
          {t('adminNoResults', { q })}
        </EmptyState>
      ) : (
        <section className="flex flex-col gap-4" data-testid="admin-results">
          <p className="text-sm text-muted">
            {t('adminResultCount', { count: results.data.length })}
          </p>
          {results.data.map((u) => (
            <UserCard
              key={u.id}
              user={u}
              isSelf={u.id === me?.id}
              onAction={(kind, user) => {
                setDone(null);
                setDialog({ kind, user });
              }}
            />
          ))}
        </section>
      )}

      {dialog && (
        <ConfirmDialog
          kind={dialog.kind}
          user={dialog.user}
          onClose={() => setDialog(null)}
          onDone={(u) => onDone(dialog.kind, u)}
        />
      )}
    </div>
  );
}
