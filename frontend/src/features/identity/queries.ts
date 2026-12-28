import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { orKept } from '@/lib/device';
import { identityApi } from './api';

export const meQuery = queryOptions({ queryKey: ['me'], queryFn: ({ signal }) => orKept('me', () => identityApi.me(signal)) });

/** Only below `RequireSession`, which has already loaded the person. */
export const useMe = () => useSuspenseQuery(meQuery).data;

export function useUpdateMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: identityApi.update,
    onSuccess: (me) => client.setQueryData(meQuery.queryKey, me),
  });
}
