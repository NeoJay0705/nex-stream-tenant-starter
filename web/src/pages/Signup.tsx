import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { ApiError, call, errorMessage, fieldMessages } from '../api/errors';
import { Alert, Button, Field } from '../components/ui';
import { MailIcon } from '../components/Icons';
import { useLanguage } from '../i18n/useLanguage';
import { AuthCard } from './AuthCard';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HANDLE_RE = /^[a-z0-9_]{3,20}$/;

export function Signup() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const [form, setForm] = useState({ email: '', password: '', handle: '', displayName: '' });
  const [touched, setTouched] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const signup = useMutation({
    mutationFn: () =>
      call(
        api.POST('/auth/signup', {
          body: {
            email: form.email.trim(),
            password: form.password,
            handle: form.handle.trim().toLowerCase(),
            display_name: form.displayName.trim(),
            locale,
          },
        }),
      ),
  });

  const handle = form.handle.trim().toLowerCase();
  const local: Record<string, string | undefined> = {
    email: EMAIL_RE.test(form.email.trim()) ? undefined : t('validEmail'),
    password: form.password.length >= 8 ? undefined : t('validPasswordMin'),
    handle: HANDLE_RE.test(handle) ? undefined : t('validHandle'),
    display_name:
      form.displayName.trim() === ''
        ? t('commonRequired')
        : form.displayName.trim().length > 50
          ? t('validDisplayNameMax')
          : undefined,
  };
  const server = fieldMessages(t, signup.error);
  const code = signup.error instanceof ApiError ? signup.error.code : undefined;
  const fieldLevel =
    code === 'email_taken' || code === 'handle_taken' || Object.keys(server).length > 0;
  const err = (k: string) => (touched ? local[k] : undefined) ?? server[k];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(local).some(Boolean)) return;
    signup.mutate();
  };

  if (signup.isSuccess) {
    return (
      <AuthCard
        testId="signup-done"
        icon={<MailIcon width={36} height={36} className="text-accent-from" />}
        title={t('signupDoneTitle')}
        subtitle={t('signupDoneBody', { email: form.email.trim() })}
      >
        <Link to="/login" className="btn btn-primary btn-lg w-full">
          {t('signupGoLogin')}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard testId="signup-page" title={t('signupTitle')} subtitle={t('signupSubtitle')}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {signup.error && !fieldLevel && <Alert tone="error">{errorMessage(t, signup.error)}</Alert>}
        <Field
          label={t('fieldEmail')}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={set('email')}
          error={
            err('email') ?? (code === 'email_taken' ? errorMessage(t, signup.error) : undefined)
          }
        />
        <Field
          label={t('fieldPassword')}
          type="password"
          name="password"
          autoComplete="new-password"
          hint={t('fieldPasswordHint')}
          value={form.password}
          onChange={set('password')}
          error={err('password')}
        />
        <Field
          label={t('fieldHandle')}
          name="handle"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          hint={t('fieldHandleHint', { handle: handle || 'handle' })}
          value={form.handle}
          onChange={set('handle')}
          error={
            err('handle') ?? (code === 'handle_taken' ? errorMessage(t, signup.error) : undefined)
          }
        />
        <Field
          label={t('fieldDisplayName')}
          name="display_name"
          autoComplete="nickname"
          value={form.displayName}
          onChange={set('displayName')}
          error={err('display_name')}
        />
        <Button type="submit" className="btn btn-primary btn-lg mt-1" busy={signup.isPending}>
          {t('signupSubmit')}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {t('signupHaveAccount')}{' '}
        <Link to="/login" className="font-semibold text-fg underline-offset-4 hover:underline">
          {t('signupLogin')}
        </Link>
      </p>
    </AuthCard>
  );
}
