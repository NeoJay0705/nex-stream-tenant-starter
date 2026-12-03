import { useTranslation } from 'react-i18next';
import { EyeIcon } from './Icons';
import { formatCount } from '../lib/format';

export function ViewerCount({ count, className = '' }: { count: number; className?: string }) {
  const { t, i18n } = useTranslation();
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums ${className}`}
      title={t('commonViewersAria', { count })}
      aria-label={t('commonViewersAria', { count })}
    >
      <EyeIcon width={16} height={16} />
      <span data-testid="viewer-count" data-count={count}>
        {formatCount(count, i18n.language)}
      </span>
    </span>
  );
}
