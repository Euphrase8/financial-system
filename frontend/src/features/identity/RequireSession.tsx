import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { ErrorState } from '@/components/shared/States';
import { Skeleton } from '@/components/ui/Skeleton';
import { ApiError, onUnauthorized } from '@/lib/api';
import { forgetKept } from '@/lib/device';
import { useLocked } from '@/lib/lock';
import { LockScreen } from './LockScreen';
import { meQuery } from './queries';

const SIGN_IN = '/auth/sign-in';

/** Everything inside needs a signed-in person. A session that ends later leads back to sign-in. */
export function RequireSession() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { data, error, refetch } = useQuery(meQuery);
  const locked = useLocked();

  useEffect(
    () =>
      onUnauthorized(() => {
        void Promise.resolve(navigate(SIGN_IN, { replace: true })).then(() => client.clear());
        void forgetKept();
      }),
    [client, navigate],
  );

  if (data) return locked ? <LockScreen userId={data.id} /> : <Outlet />;
  if (error instanceof ApiError && error.status === 401) return <Navigate to={SIGN_IN} replace />;
  if (error) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      </main>
    );
  }
  return <FrameSkeleton />;
}

function FrameSkeleton() {
  return (
    <div role="status" className="flex min-h-dvh">
      <span className="sr-only">Opening your account</span>
      <div className="hidden w-60 shrink-0 content-start gap-4 border-r border-line p-6 lg:grid">
        <Skeleton className="mb-4 h-6 w-32" />
        <Skeleton className="w-24" />
        <Skeleton className="w-28" />
        <Skeleton className="w-20" />
      </div>
      <div className="grid flex-1 content-start gap-6 p-6">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-10 w-56" />
        <Skeleton />
        <Skeleton className="w-4/5" />
        <Skeleton />
      </div>
    </div>
  );
}
