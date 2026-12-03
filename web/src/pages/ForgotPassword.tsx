import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { call, errorMessage } from '../api/errors';
import { Alert, Button, Field } from '../components/ui';
import { MailIcon } from '../components/Icons';
import { AuthCard } from './AuthCard';

export function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const request = useMutation({
    mutationFn: () =>
      call(api.POST('/auth/password-reset/request', { body: { email: email.trim() } })),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    request.mutate();
  };

  if (request.isSuccess) {
    return (
      <AuthCard
        testId="forgot-done"
        icon={<MailIcon width={36} height={36} className="text-accent-from" />}
        title={t('forgotDoneTitle')}
        subtitle={t('forgotDoneBody', { email: email.trim() })}
      >
        <Link to="/login" className="btn btn-ghost btn-lg w-full">
          {t('forgotBackLogin')}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard testId="forgot-page" title={t('forgotTitle')} subtitle={t('forgotSubtitle')}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {request.error && <Alert tone="error">{errorMessage(t, request.error)}</Alert>}
        <Field
          label={t('fieldEmail')}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button
          type="submit"
          className="btn btn-primary btn-lg"
          busy={request.isPending}
          disabled={!email}
        >
          {t('forgotSubmit')}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-semibold text-muted hover:text-fg">
          {t('forgotBackLogin')}
        </Link>
      </p>
    </AuthCard>
  );
}
