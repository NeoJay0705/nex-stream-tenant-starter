import { useTranslation } from 'react-i18next';
import { LockIcon } from '../components/Icons';
import { EmptyState } from '../components/ui';

/** T5 replaces this placeholder with the operator console. */
export function Admin() {
  const { t } = useTranslation();
  return (
    <EmptyState
      testId="admin-placeholder"
      icon={<LockIcon width={28} height={28} />}
      title={t('adminPlaceholderTitle')}
    >
      {t('adminPlaceholderBody')}
    </EmptyState>
  );
}
