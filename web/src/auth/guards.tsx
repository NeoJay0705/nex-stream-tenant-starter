import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useMe } from '../api/queries';
import type { Me } from '../api/types';
import { Skeleton } from '../components/ui';
import { NotFound } from '../pages/NotFound';

function PageSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4" aria-hidden="true">
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

/** Guests go to the login page and come back afterwards (design §5). */
export function RequireAuth({ children }: { children: (me: Me) => ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <PageSkeleton />;
  if (!me.data) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <>{children(me.data)}</>;
}

/** Creator area: operators have no creator area (not found). */
export function RequireCreator({ children }: { children: (me: Me) => ReactNode }) {
  return (
    <RequireAuth>
      {(me) => (me.role === 'operator' ? <NotFound /> : <>{children(me)}</>)}
    </RequireAuth>
  );
}

/** Operator console: everyone else (guests included) gets the not-found page. */
export function RequireOperator({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return <PageSkeleton />;
  if (me.data?.role !== 'operator') return <NotFound />;
  return <>{children}</>;
}
