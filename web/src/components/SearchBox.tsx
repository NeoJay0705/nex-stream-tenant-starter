import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SEARCH_MAX } from '../api/queries';
import { SearchIcon } from './Icons';

/**
 * Header search box (Q16): Enter opens `/search?q=`. Typing alone sends nothing; the results page
 * decides whether the text is long enough to search.
 */
export function SearchBox({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  // On the results page the box shows the searched text; a new `?q=` (back / forward) resets it.
  const current = pathname === '/search' ? (params.get('q') ?? '') : '';
  return (
    <Form
      key={current}
      initial={current}
      className={className}
      onSubmit={(q) => void navigate(`/search?q=${encodeURIComponent(q)}`)}
      label={t('searchLabel')}
      placeholder={t('searchPlaceholder')}
    />
  );
}

function Form({
  initial,
  className,
  onSubmit,
  label,
  placeholder,
}: {
  initial: string;
  className: string;
  onSubmit: (q: string) => void;
  label: string;
  placeholder: string;
}) {
  const [value, setValue] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(value.trim());
  };
  return (
    <form
      role="search"
      onSubmit={submit}
      className={`relative min-w-0 ${className}`}
      data-testid="search-form"
    >
      <SearchIcon
        width={16}
        height={16}
        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint"
      />
      <input
        type="search"
        name="q"
        value={value}
        maxLength={SEARCH_MAX}
        autoComplete="off"
        enterKeyHint="search"
        aria-label={label}
        placeholder={placeholder}
        data-testid="search-input"
        onChange={(e) => setValue(e.target.value)}
        className="input min-h-10 rounded-full pr-4 pl-10 text-sm"
      />
    </form>
  );
}
