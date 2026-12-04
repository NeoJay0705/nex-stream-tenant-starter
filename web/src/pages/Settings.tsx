import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { call, errorMessage, fieldMessages } from '../api/errors';
import { CHAT_BANS_KEY, MY_REPLAYS_KEY } from '../api/queries';
import type { Me } from '../api/types';
import { Avatar } from '../components/Cover';
import { Alert, Button, Field, Modal } from '../components/ui';
import { LOCALES } from '../i18n/locale';
import { useLanguage } from '../i18n/useLanguage';

function Section({
  title,
  help,
  children,
  tone,
  testId,
}: {
  title: string;
  help?: string;
  children: ReactNode;
  tone?: 'danger';
  testId?: string;
}) {
  return (
    <section
      data-testid={testId}
      className={`panel p-5 sm:p-6 ${tone === 'danger' ? 'border-danger/30' : ''}`}
    >
      <h2 className={`text-xl ${tone === 'danger' ? 'text-danger' : ''}`}>{title}</h2>
      {help && <p className="mt-1.5 mb-5 text-sm break-words text-muted">{help}</p>}
      {!help && <div className="mb-5" />}
      {children}
    </section>
  );
}

function ProfileForm({ me }: { me: Me }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [name, setName] = useState(me.display_name);
  const save = useMutation({
    mutationFn: () => call(api.PATCH('/me', { body: { display_name: name.trim() } })),
    onSuccess: (updated) => qc.setQueryData(['me'], updated),
  });
  const tooLong = name.trim().length > 50;
  const empty = name.trim() === '';
  const server = fieldMessages(t, save.error);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!empty && !tooLong) save.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex min-w-0 items-center gap-4">
        <Avatar handle={me.handle ?? me.display_name} displayName={me.display_name} size="lg" />
        <div className="min-w-0 text-sm text-muted">
          <p className="truncate">{t('settingsEmailLabel', { email: me.email })}</p>
          {me.handle && (
            <p className="truncate">{t('settingsHandleLabel', { handle: me.handle })}</p>
          )}
        </div>
      </div>
      {save.isSuccess && (
        <Alert tone="success" testId="profile-saved">
          {t('commonSaved')}
        </Alert>
      )}
      {save.error && !server.display_name && (
        <Alert tone="error">{errorMessage(t, save.error)}</Alert>
      )}
      <Field
        label={t('fieldDisplayName')}
        name="display_name"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          save.reset();
        }}
        error={tooLong ? t('validDisplayNameMax') : (server.display_name ?? undefined)}
      />
      <div>
        <Button
          type="submit"
          className="btn btn-primary"
          busy={save.isPending}
          disabled={empty || name.trim() === me.display_name}
        >
          {t('commonSave')}
        </Button>
      </div>
    </form>
  );
}

function LanguagePicker() {
  const { t } = useTranslation();
  const { locale, setLocale } = useLanguage();
  const label = { 'zh-TW': '繁體中文', en: 'English' } as const;
  return (
    <div role="radiogroup" aria-label={t('settingsLanguage')} className="flex flex-wrap gap-3">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          lang={l}
          aria-checked={locale === l}
          onClick={() => setLocale(l)}
          className={`btn min-w-32 border ${
            locale === l
              ? 'border-accent-to bg-accent-to/15 text-fg'
              : 'border-line-strong text-muted hover:text-fg'
          }`}
        >
          {label[l]}
        </button>
      ))}
    </div>
  );
}

function PasswordForm() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [touched, setTouched] = useState(false);
  const change = useMutation({
    mutationFn: () =>
      call(api.POST('/me/password', { body: { current_password: current, new_password: next } })),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setTouched(false);
    },
  });
  const server = fieldMessages(t, change.error);
  const nextError =
    (touched && next.length < 8 ? t('validPasswordMin') : undefined) ?? server.new_password;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!current || next.length < 8) return;
    change.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {change.isSuccess && (
        <Alert tone="success" testId="password-changed">
          {t('settingsPasswordChanged')}
        </Alert>
      )}
      {change.error && !server.new_password && (
        <Alert tone="error">{errorMessage(t, change.error)}</Alert>
      )}
      <Field
        label={t('fieldCurrentPassword')}
        type="password"
        name="current_password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => {
          setCurrent(e.target.value);
          change.reset();
        }}
      />
      <Field
        label={t('fieldNewPassword')}
        type="password"
        name="new_password"
        autoComplete="new-password"
        hint={t('fieldPasswordHint')}
        value={next}
        onChange={(e) => {
          setNext(e.target.value);
          change.reset();
        }}
        error={nextError}
      />
      <div>
        <Button
          type="submit"
          className="btn btn-primary"
          busy={change.isPending}
          disabled={!current || !next}
        >
          {t('settingsPasswordSubmit')}
        </Button>
      </div>
    </form>
  );
}

function DeleteAccount() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const del = useMutation({
    mutationFn: () => call(api.POST('/me/delete', { body: { password } })),
    onSuccess: async () => {
      // Navigate first: clearing the account while on /settings would bounce to the login page.
      await navigate('/', { replace: true });
      qc.setQueryData(['me'], null);
      qc.removeQueries({ queryKey: ['myChannel'] });
      qc.removeQueries({ queryKey: MY_REPLAYS_KEY });
      qc.removeQueries({ queryKey: CHAT_BANS_KEY });
      // The deleted channel's replays and search hits are gone.
      void qc.invalidateQueries({ queryKey: ['replays'] });
      void qc.invalidateQueries({ queryKey: ['replay'] });
      void qc.invalidateQueries({ queryKey: ['search'] });
      void qc.invalidateQueries({ queryKey: ['channel'] });
      void qc.invalidateQueries({ queryKey: ['channels'] });
    },
  });
  const close = () => {
    setOpen(false);
    setPassword('');
    del.reset();
  };
  return (
    <>
      <div>
        <button
          type="button"
          className="btn btn-danger"
          data-testid="delete-account"
          onClick={() => setOpen(true)}
        >
          {t('settingsDeleteButton')}
        </button>
      </div>
      {open && (
        <Modal title={t('settingsDeleteTitle')} onClose={close}>
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (password) del.mutate();
            }}
          >
            <p className="text-sm text-muted">{t('settingsDeleteBody')}</p>
            {del.error && <Alert tone="error">{errorMessage(t, del.error)}</Alert>}
            <Field
              label={t('fieldPassword')}
              type="password"
              name="delete_password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" className="btn btn-ghost" onClick={close}>
                {t('commonCancel')}
              </button>
              <Button
                type="submit"
                className="btn btn-danger"
                busy={del.isPending}
                disabled={!password}
              >
                {t('settingsDeleteConfirm')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function Settings({ me }: { me: Me }) {
  const { t } = useTranslation();
  return (
    <div
      className="fade-in mx-auto flex w-full max-w-2xl flex-col gap-6"
      data-testid="settings-page"
    >
      <header className="mb-2">
        <h1 className="text-3xl sm:text-4xl">{t('settingsTitle')}</h1>
        <p className="mt-2 text-muted">{t('settingsSubtitle')}</p>
      </header>
      <Section title={t('settingsProfile')} testId="settings-profile">
        <ProfileForm key={me.id} me={me} />
      </Section>
      <Section
        title={t('settingsLanguage')}
        help={t('settingsLanguageHelp')}
        testId="settings-language"
      >
        <LanguagePicker />
      </Section>
      <Section
        title={t('settingsPassword')}
        help={t('settingsPasswordHelp')}
        testId="settings-password"
      >
        <PasswordForm />
      </Section>
      <Section
        title={t('settingsDanger')}
        help={t('settingsDangerBody')}
        tone="danger"
        testId="settings-danger"
      >
        <DeleteAccount />
      </Section>
    </div>
  );
}
