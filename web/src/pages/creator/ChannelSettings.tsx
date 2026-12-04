import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { call, errorMessage } from '../../api/errors';
import { CHAT_BANS_KEY, useChatBans, useReplaysAndChat } from '../../api/queries';
import type { CreatorChannel, Me, QualityMode } from '../../api/types';
import { Cover } from '../../components/Cover';
import { Alert, Button, Field, Skeleton } from '../../components/ui';
import { useLanguage } from '../../i18n/useLanguage';
import { CreatorShell, MY_CHANNEL_KEY, WithChannel } from './parts';

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const TITLE_MAX = 100;

function Section({
  title,
  help,
  testId,
  children,
}: {
  title: string;
  help: string;
  testId: string;
  children: ReactNode;
}) {
  return (
    <section className="panel p-5 sm:p-6" data-testid={testId}>
      <h2 className="text-xl">{title}</h2>
      <p className="mt-1.5 mb-5 text-sm break-words text-muted">{help}</p>
      {children}
    </section>
  );
}

function useUpdateChannel() {
  const qc = useQueryClient();
  return (channel: CreatorChannel) => qc.setQueryData(MY_CHANNEL_KEY, channel);
}

function TitleForm({ channel, me }: { channel: CreatorChannel; me: Me }) {
  const { t } = useTranslation();
  const store = useUpdateChannel();
  const saved = channel.title ?? '';
  const [title, setTitle] = useState(saved);
  const save = useMutation({
    mutationFn: () => call(api.PATCH('/me/channel', { body: { title: title.trim() } })),
    onSuccess: store,
  });
  const tooLong = title.trim().length > TITLE_MAX;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!tooLong) save.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {save.isSuccess && (
        <Alert tone="success" testId="title-saved">
          {t('commonSaved')}
        </Alert>
      )}
      {save.error && <Alert tone="error">{errorMessage(t, save.error)}</Alert>}
      <Field
        label={t('fieldChannelTitle')}
        name="title"
        value={title}
        placeholder={t('homeDefaultTitle', { name: me.display_name })}
        onChange={(e) => {
          setTitle(e.target.value);
          save.reset();
        }}
        error={tooLong ? t('validChannelTitleMax') : undefined}
      />
      <div>
        <Button
          type="submit"
          className="btn btn-primary"
          busy={save.isPending}
          disabled={tooLong || title.trim() === saved}
        >
          {t('commonSave')}
        </Button>
      </div>
    </form>
  );
}

function CoverForm({ channel, me }: { channel: CreatorChannel; me: Me }) {
  const { t } = useTranslation();
  const store = useUpdateChannel();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const upload = useMutation({
    mutationFn: (f: File) =>
      call(
        api.PUT('/me/channel/cover', {
          // The generated type of a binary field is `string`; the serializer sends the File.
          body: { file: f as unknown as string },
          bodySerializer: () => {
            const form = new FormData();
            form.append('file', f);
            return form;
          },
        }),
      ),
    onSuccess: (updated) => {
      store(updated);
      setFile(null);
    },
  });

  const choose = (f: File | undefined) => {
    upload.reset();
    if (!f) return;
    if (!COVER_TYPES.includes(f.type)) {
      setProblem(t('chCoverBadType'));
      setFile(null);
    } else if (f.size > MAX_COVER_BYTES) {
      setProblem(t('chCoverTooBig'));
      setFile(null);
    } else {
      setProblem(null);
      setFile(f);
    }
    if (input.current) input.current.value = '';
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        className="relative aspect-video w-full max-w-sm overflow-hidden rounded-lg border border-line"
        data-testid="cover-preview"
        data-source={preview ? 'new' : channel.cover_url ? 'current' : 'generated'}
      >
        <Cover
          handle={me.handle ?? me.display_name}
          displayName={me.display_name}
          coverUrl={preview ?? channel.cover_url}
        />
      </div>
      {preview && <p className="text-sm text-muted">{t('chCoverPreviewNote')}</p>}
      {upload.isSuccess && (
        <Alert tone="success" testId="cover-saved">
          {t('chCoverSaved')}
        </Alert>
      )}
      {problem && <Alert tone="error">{problem}</Alert>}
      {upload.error && <Alert tone="error">{errorMessage(t, upload.error)}</Alert>}
      <input
        ref={input}
        type="file"
        accept={COVER_TYPES.join(',')}
        className="hidden"
        tabIndex={-1}
        data-testid="cover-input"
        onChange={(e) => choose(e.target.files?.[0])}
      />
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <button type="button" className="btn btn-ghost" onClick={() => input.current?.click()}>
          {t('chCoverChoose')}
        </button>
        <span className="min-w-0 text-sm break-all text-muted">
          {file ? file.name : t('chCoverNone')}
        </span>
      </div>
      <div>
        <Button
          type="button"
          className="btn btn-primary"
          busy={upload.isPending}
          disabled={!file}
          data-testid="cover-upload"
          onClick={() => file && upload.mutate(file)}
        >
          {t('chCoverUpload')}
        </Button>
      </div>
    </div>
  );
}

function QualityForm({ channel }: { channel: CreatorChannel }) {
  const { t } = useTranslation();
  const store = useUpdateChannel();
  const [mode, setMode] = useState<QualityMode>(channel.quality_mode);
  const save = useMutation({
    mutationFn: () => call(api.PATCH('/me/channel', { body: { quality_mode: mode } })),
    onSuccess: store,
  });
  const options: { value: QualityMode; title: string; note: string }[] = [
    { value: 'source_only', title: t('chQualitySourceTitle'), note: t('chQualitySourceNote') },
    { value: 'abr', title: t('chQualityAbrTitle'), note: t('chQualityAbrNote') },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={t('chQualitySection')} className="flex flex-col gap-3">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={mode === o.value}
            data-testid={`quality-${o.value}`}
            onClick={() => {
              setMode(o.value);
              save.reset();
            }}
            className={`flex min-w-0 flex-col items-start gap-1 rounded-lg border p-4 text-left ${
              mode === o.value
                ? 'border-accent-to bg-accent-to/15'
                : 'border-line-strong hover:bg-white/[0.04]'
            }`}
          >
            <span className="font-semibold">{o.title}</span>
            <span className="text-sm break-words text-muted">{o.note}</span>
          </button>
        ))}
      </div>
      <Alert tone="warning" testId="quality-warning">
        {t('chQualityWarning')}
      </Alert>
      {save.isSuccess && save.data.server_url && (
        <Alert tone="success" testId="quality-saved">
          <p>{t('chQualitySaved', { url: save.data.server_url })}</p>
          <Link to="/creator" className="mt-2 inline-block font-semibold underline">
            {t('chQualityToDashboard')}
          </Link>
        </Alert>
      )}
      {save.error && <Alert tone="error">{errorMessage(t, save.error)}</Alert>}
      <div>
        <Button
          type="button"
          className="btn btn-primary"
          busy={save.isPending}
          disabled={mode === channel.quality_mode}
          data-testid="quality-save"
          onClick={() => save.mutate()}
        >
          {t('commonSave')}
        </Button>
      </div>
    </div>
  );
}

/** Q2: record broadcasts as replays. A switch applies at once; it affects the next broadcast only. */
function SaveReplaysSwitch({ channel }: { channel: CreatorChannel }) {
  const { t } = useTranslation();
  const store = useUpdateChannel();
  const save = useMutation({
    mutationFn: (value: boolean) =>
      call(api.PATCH('/me/channel', { body: { save_replays: value } })),
    onSuccess: store,
  });
  const on = channel.save_replays;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <span id="save-replays-label" className="min-w-0 font-semibold">
          {t('chSaveReplaysLabel')}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="save-replays-label"
          aria-describedby="save-replays-note"
          data-testid="save-replays-switch"
          disabled={save.isPending}
          onClick={() => save.mutate(!on)}
          className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition-colors disabled:cursor-wait disabled:opacity-60 ${
            on ? 'border-accent-to bg-accent-to' : 'border-line-strong bg-white/10'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${
              on ? 'translate-x-5' : ''
            }`}
          />
        </button>
      </div>
      <p id="save-replays-note" className="text-sm break-words text-muted">
        {t('chSaveReplaysNote')}
      </p>
      {save.error && <Alert tone="error">{errorMessage(t, save.error)}</Alert>}
    </div>
  );
}

/** R7: users banned from the chat room, with unban and "load more". */
function BannedUsers() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const qc = useQueryClient();
  const q = useChatBans();
  const unban = useMutation({
    mutationFn: (userId: string) =>
      call(
        api.DELETE('/me/channel/chat/bans/{user_id}', { params: { path: { user_id: userId } } }),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: CHAT_BANS_KEY }),
  });
  const bans = q.data;
  if (!bans) {
    return q.isError ? (
      <div className="flex flex-col items-start gap-3">
        <Alert tone="error">{errorMessage(t, q.error)}</Alert>
        <button type="button" className="btn btn-ghost" onClick={() => void q.refetch()}>
          {t('commonRetry')}
        </button>
      </div>
    ) : (
      <div aria-hidden="true">
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  if (bans.length === 0) {
    return (
      <p className="text-sm text-muted" data-testid="bans-empty">
        {t('chBansEmpty')}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {unban.error && <Alert tone="error">{errorMessage(t, unban.error)}</Alert>}
      <ul className="divide-y divide-line" data-testid="bans-list">
        {bans.map((b) => (
          <li
            key={b.user_id}
            className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3"
            data-testid="ban-row"
            data-user={b.user_id}
          >
            <div className="min-w-0">
              <p className="font-medium break-words" data-testid="ban-name">
                {b.display_name}
              </p>
              <p className="text-sm text-muted">
                {t('chBansBannedAt', {
                  date: new Intl.DateTimeFormat(locale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(Date.parse(b.banned_at)),
                })}
              </p>
            </div>
            <Button
              type="button"
              className="btn btn-ghost"
              busy={unban.isPending && unban.variables === b.user_id}
              disabled={unban.isPending}
              aria-label={t('chBansUnbanAria', { name: b.display_name })}
              data-testid="ban-unban"
              onClick={() => unban.mutate(b.user_id)}
            >
              {t('chBansUnban')}
            </Button>
          </li>
        ))}
      </ul>
      {q.hasNextPage && (
        <div className="flex justify-center">
          <Button
            type="button"
            className="btn btn-ghost"
            busy={q.isFetchingNextPage}
            data-testid="bans-load-more"
            onClick={() => void q.fetchNextPage()}
          >
            {t('commonLoadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}

export function ChannelSettings({ me }: { me: Me }) {
  const { t } = useTranslation();
  const replaysAndChat = useReplaysAndChat() === 'on';
  return (
    <CreatorShell
      title={t('chSettingsTitle')}
      subtitle={t('chSettingsSubtitle')}
      testId="channel-settings-page"
    >
      <WithChannel>
        {(channel) => (
          <>
            <Section title={t('chTitleSection')} help={t('chTitleHelp')} testId="settings-title">
              <TitleForm key={me.id} channel={channel} me={me} />
            </Section>
            <Section title={t('chCoverSection')} help={t('chCoverHelp')} testId="settings-cover">
              <CoverForm channel={channel} me={me} />
            </Section>
            <Section
              title={t('chQualitySection')}
              help={t('chQualityHelp')}
              testId="settings-quality"
            >
              <QualityForm key={me.id} channel={channel} />
            </Section>
            {replaysAndChat && (
              <>
                <Section
                  title={t('chReplaysSection')}
                  help={t('chReplaysHelp')}
                  testId="settings-replays"
                >
                  <SaveReplaysSwitch channel={channel} />
                </Section>
                <Section title={t('chBansSection')} help={t('chBansHelp')} testId="settings-bans">
                  <BannedUsers />
                </Section>
              </>
            )}
          </>
        )}
      </WithChannel>
    </CreatorShell>
  );
}
