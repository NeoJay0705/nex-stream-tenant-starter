import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="nx-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--nx-color-accent-from)" />
          <stop offset="1" stopColor="var(--nx-color-accent-to)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#nx-logo-g)" />
      <path d="M12 9.5v13l11-6.5z" fill="#fff" />
    </svg>
  );
}

export function Logo() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="group flex items-center gap-2.5 rounded-md" aria-label={t('brand')}>
      <span className="transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-105">
        <LogoMark />
      </span>
      <span className="text-xl font-extrabold tracking-tight">{t('brand')}</span>
    </Link>
  );
}
