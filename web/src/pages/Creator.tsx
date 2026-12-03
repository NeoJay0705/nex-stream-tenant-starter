import { useTranslation } from 'react-i18next';
import type { Me } from '../api/types';
import { MailIcon, RadioIcon } from '../components/Icons';
import { EmptyState } from '../components/ui';
import { AuthCard } from './AuthCard';
import { ResendVerification } from './VerifyEmail';

/** T3 builds the guard states only; T4 replaces the verified placeholder with the dashboard. */
export function Creator({ me }: { me: Me }) {
  const { t } = useTranslation();
  if (!me.email_verified) {
    return (
      <AuthCard
        testId="creator-verify"
        icon={<MailIcon width={36} height={36} className="text-accent-from" />}
        title={t('creatorVerifyTitle')}
        subtitle={t('creatorVerifyBody', { email: me.email })}
      >
        <ResendVerification />
      </AuthCard>
    );
  }
  return (
    <EmptyState
      testId="creator-placeholder"
      icon={<RadioIcon width={28} height={28} />}
      title={t('creatorPlaceholderTitle')}
    >
      {t('creatorPlaceholderBody')}
    </EmptyState>
  );
}
