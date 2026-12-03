import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { call, errorMessage } from '../api/errors';
import { useMe } from '../api/queries';
import { Alert, Button } from '../components/ui';
import { CheckIcon, MailIcon, Spinner } from '../components/Icons';
import { AuthCard } from './AuthCard';

/** Resend button shared with the creator guard. Needs a session. */
export function ResendVerification() {
  const { t } = useTranslation();
  const resend = useMutation({ mutationFn: () => call(api.POST('/auth/resend-verification')) });
  return (
    <div className="flex flex-col gap-3">
      {resend.isSuccess && (
        <Alert tone="success" testId="resend-ok">
          {t('verifyResent')}
        </Alert>
      )}
      {resend.error && <Alert tone="error">{errorMessage(t, resend.error)}</Alert>}
      <Button
        type="button"
        className="btn btn-primary btn-lg"
        busy={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {t('verifyResend')}
      </Button>
    </div>
  );
}

export function VerifyEmail() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token');
  const qc = useQueryClient();
  const me = useMe().data;
  const started = useRef(false);

  const verify = useMutation({
    mutationFn: (tok: string) => call(api.POST('/auth/verify-email', { body: { token: tok } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });

  useEffect(() => {
    // The token is single use: never submit it twice (StrictMode, re-renders).
    if (token && !started.current) {
      started.current = true;
      verify.mutate(token);
    }
  }, [token, verify]);

  if (!token) {
    return (
      <AuthCard
        testId="verify-missing"
        icon={<MailIcon width={36} height={36} className="text-accent-from" />}
        title={t('verifyTitle')}
        subtitle={t('verifyMissingBody')}
      >
        {me ? (
          <ResendVerification />
        ) : (
          <Link to="/login" className="btn btn-primary btn-lg w-full">
            {t('navLogin')}
          </Link>
        )}
      </AuthCard>
    );
  }

  if (verify.isSuccess) {
    return (
      <AuthCard
        testId="verify-success"
        icon={<CheckIcon width={36} height={36} className="text-success" />}
        title={t('verifySuccessTitle')}
        subtitle={t('verifySuccessBody')}
      >
        {me ? (
          <Link to="/creator" className="btn btn-primary btn-lg w-full">
            {t('verifyToChannel')}
          </Link>
        ) : (
          <Link to="/login" className="btn btn-primary btn-lg w-full">
            {t('navLogin')}
          </Link>
        )}
      </AuthCard>
    );
  }

  if (verify.isError) {
    return (
      <AuthCard
        testId="verify-failed"
        icon={<MailIcon width={36} height={36} className="text-danger" />}
        title={t('verifyFailedTitle')}
        subtitle={verify.error ? errorMessage(t, verify.error) : t('verifyFailedBody')}
      >
        {me ? (
          <ResendVerification />
        ) : (
          <>
            <p className="mb-4 text-sm text-muted">{t('verifyLoginToResend')}</p>
            <Link to="/login" className="btn btn-primary btn-lg w-full">
              {t('navLogin')}
            </Link>
          </>
        )}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      testId="verify-checking"
      icon={<Spinner width={36} height={36} className="text-accent-to" />}
      title={t('verifyTitle')}
      subtitle={t('verifyChecking')}
    >
      <div className="skeleton h-12" />
    </AuthCard>
  );
}
