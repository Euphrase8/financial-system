import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { SystemPage } from '@/components/system/SystemPage';
import { ApiError } from '@/lib/api';

/** One record: its skeleton, its error, or "not found". */
export function Loaded<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (query.error instanceof ApiError && query.error.status === 404) return <SystemPage kind="not-found" />;
  if (query.error) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  return <LoadingState label="Loading" rows={8} />;
}
