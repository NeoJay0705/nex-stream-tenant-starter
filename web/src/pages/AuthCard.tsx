import type { ReactNode } from 'react';
import { LogoMark } from '../components/Logo';

/** Centered card used by every account screen. */
export function AuthCard({
  title,
  subtitle,
  children,
  icon,
  testId,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  icon?: ReactNode;
  testId?: string;
}) {
  return (
    <div className="fade-in mx-auto w-full max-w-md py-4 sm:py-10" data-testid={testId}>
      <div className="panel p-6 shadow-2xl shadow-black/40 sm:p-8">
        <div className="mb-6 flex flex-col gap-3">
          {icon ?? <LogoMark size={40} />}
          <h1 className="text-2xl break-words sm:text-3xl">{title}</h1>
          {subtitle && <p className="break-words text-muted">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
