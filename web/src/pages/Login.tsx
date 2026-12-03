import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/errors';
import { useMe } from '../api/queries';
import { safeNext, useLogin } from '../auth/useAuth';
import { Alert, Button, Field } from '../components/ui';
import { AuthCard } from './AuthCard';

export function Login() {
  const { t } = useTranslation();
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const notice = (location.state as { notice?: string } | null)?.notice;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (me.data && !login.isPending && !login.isSuccess) return <Navigate to={next} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate(
      { email: email.trim(), password },
      { onSuccess: () => void navigate(next, { replace: true }) },
    );
  };

  return (
    <AuthCard testId="login-page" title={t('loginTitle')} subtitle={t('loginSubtitle')}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {notice === 'password-reset' && <Alert tone="success">{t('loginNotice')}</Alert>}
        {login.error && <Alert tone="error">{errorMessage(t, login.error)}</Alert>}
        <Field
          label={t('fieldEmail')}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label={t('fieldPassword')}
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-sm font-medium text-muted hover:text-fg">
            {t('loginForgot')}
          </Link>
        </div>
        <Button
          type="submit"
          className="btn btn-primary btn-lg"
          busy={login.isPending}
          disabled={!email || !password}
        >
          {t('loginSubmit')}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {t('loginNoAccount')}{' '}
        <Link to="/signup" className="font-semibold text-fg underline-offset-4 hover:underline">
          {t('loginCreate')}
        </Link>
      </p>
    </AuthCard>
  );
}
