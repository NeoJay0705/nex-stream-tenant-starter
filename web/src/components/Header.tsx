import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useMe } from '../api/queries';
import { useLogout } from '../auth/useAuth';
import { useLanguage } from '../i18n/useLanguage';
import { LOCALES, type Locale } from '../i18n/locale';
import { Avatar } from './Cover';
import { ChevronIcon } from './Icons';
import { Logo } from './Logo';
import { SearchBox } from './SearchBox';
import { Skeleton } from './ui';

const LOCALE_LABEL: Record<Locale, string> = { 'zh-TW': '中文', en: 'EN' };

export function LanguageSwitch() {
  const { t } = useTranslation();
  const { locale, setLocale } = useLanguage();
  return (
    <div
      role="group"
      aria-label={t('navLanguage')}
      className="flex rounded-full border border-line-strong bg-white/[0.04] p-0.5"
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={locale === l}
          onClick={() => setLocale(l)}
          className={`min-h-8 cursor-pointer rounded-full px-3 text-xs font-bold transition-colors ${
            locale === l ? 'bg-white/15 text-fg' : 'text-muted hover:text-fg'
          }`}
        >
          {LOCALE_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

function AccountMenu() {
  const { t } = useTranslation();
  const me = useMe().data;
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!me) return null;
  const operator = me.role === 'operator';
  const seed = me.handle ?? me.display_name;
  const item =
    'flex min-h-10 w-full cursor-pointer items-center rounded-md px-3 text-left text-sm font-medium text-fg hover:bg-white/10';

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('navAccountMenu')}
        data-testid="account-menu-button"
        onClick={() => setOpen((v) => !v)}
        className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-white/[0.04] py-0.5 pr-2 pl-0.5 transition-colors hover:bg-white/10"
      >
        <Avatar handle={seed} displayName={me.display_name} size="sm" />
        <ChevronIcon width={14} height={14} className="text-muted" />
      </button>
      {open && (
        <div
          role="menu"
          data-testid="account-menu"
          className="fade-in absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-line-strong bg-surface p-2 shadow-2xl"
          onClick={() => setOpen(false)}
        >
          <div className="mb-1 border-b border-line px-3 pt-2 pb-3">
            <p className="truncate font-semibold" data-testid="menu-display-name">
              {me.display_name}
            </p>
            <p className="truncate text-sm text-muted">{me.handle ? `@${me.handle}` : me.email}</p>
          </div>
          {!operator && (
            <Link role="menuitem" to="/creator" className={item}>
              {t('navMyChannel')}
            </Link>
          )}
          {operator && (
            <Link role="menuitem" to="/admin" className={item}>
              {t('navAdmin')}
            </Link>
          )}
          <Link role="menuitem" to="/settings" className={item}>
            {t('navSettings')}
          </Link>
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={() => logout.mutate()}
            data-testid="logout"
          >
            {t('navLogout')}
          </button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { t } = useTranslation();
  const me = useMe();
  return (
    <header className="glass-header">
      <div className="container-page flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 sm:min-h-16 sm:flex-nowrap sm:py-0">
        <div className="order-1 shrink-0">
          <Logo />
        </div>
        {/* Own row below 640 px so it fits at 360 px; between logo and navigation from 640 px. */}
        <SearchBox className="order-3 w-full sm:order-2 sm:mx-auto sm:max-w-md sm:flex-1" />
        <nav
          aria-label={t('navMainNav')}
          className="order-2 ml-auto flex items-center gap-2 sm:order-3 sm:gap-3"
        >
          <LanguageSwitch />
          {me.isPending ? (
            <Skeleton className="h-9 w-14 rounded-full" />
          ) : me.data ? (
            <AccountMenu />
          ) : (
            <>
              <Link to="/signup" className="btn btn-ghost hidden sm:inline-flex">
                {t('navSignup')}
              </Link>
              <Link to="/login" className="btn btn-primary min-h-9 px-3.5 sm:px-4">
                {t('navLogin')}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
