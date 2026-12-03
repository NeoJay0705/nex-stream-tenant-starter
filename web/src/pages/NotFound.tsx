import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CompassIcon } from '../components/Icons';
import { EmptyState } from '../components/ui';

export function NotFound({ title, body }: { title?: string; body?: string }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      testId="not-found"
      icon={<CompassIcon width={28} height={28} />}
      title={title ?? t('notFoundTitle')}
      action={
        <Link to="/" className="btn btn-primary">
          {t('commonBackHome')}
        </Link>
      }
    >
      {body ?? t('notFoundBody')}
    </EmptyState>
  );
}
