import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { clearSession } from '../api/session';
import { call, errorMessage, fieldMessages } from '../api/errors';
import { Alert, Button, Field } from '../components/ui';
import { LockIcon } from '../components/Icons';
import { AuthCard } from './AuthCard';

export function ResetPassword() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);

  const reset = useMutation({
    mutationFn: () =>
      call(api.POST('/auth/password-reset/confirm', { body: { token: token ?? '', password } })),
    onSuccess: () => {
      // A reset revokes all sessions: drop the cached one so the guest guard lets us reach /login.
      clearSession(qc);
      void navigate('/login', { state: { notice: 'password-reset' } });
    },
  });

  if (!token) {
    return (
      <AuthCard
        testId="reset-missing"
        icon={<LockIcon width={36} height={36} className="text-accent-from" />}
        title={t('resetMissingTitle')}
        subtitle={t('resetMissingBody')}
      >
        <Link to="/forgot-password" className="btn btn-primary btn-lg w-full">
          {t('resetRequestNew')}
        </Link>
      </AuthCard>
    );
  }

  const server = fieldMessages(t, reset.error);
  const pwError =
    (touched && password.length < 8 ? t('validPasswordMin') : undefined) ?? server.password;
  const confirmError = touched && confirm !== password ? t('validPasswordMatch') : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (password.length < 8 || confirm !== password) return;
    reset.mutate();
  };

  return (
    <AuthCard
      testId="reset-page"
      icon={<LockIcon width={36} height={36} className="text-accent-from" />}
      title={t('resetTitle')}
      subtitle={t('resetSubtitle')}
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {reset.error && !server.password && (
          <Alert tone="error">{errorMessage(t, reset.error)}</Alert>
        )}
        <Field
          label={t('fieldNewPassword')}
          type="password"
          name="password"
          autoComplete="new-password"
          hint={t('fieldPasswordHint')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={pwError}
        />
        <Field
          label={t('fieldConfirmPassword')}
          type="password"
          name="confirm"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={confirmError}
        />
        <Button type="submit" className="btn btn-primary btn-lg" busy={reset.isPending}>
          {t('resetSubmit')}
        </Button>
      </form>
    </AuthCard>
  );
}
