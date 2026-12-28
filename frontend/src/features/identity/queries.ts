import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { orKept } from '@/lib/device';
import { identityApi } from './api';

export const meQuery = queryOptions({ queryKey: ['me'], queryFn: ({ signal }) => orKept('me', () => identityApi.me(signal)) });

export const devicesQuery = queryOptions({ queryKey: ['devices'], queryFn: ({ signal }) => identityApi.devices(signal) });
export const pinsQuery = queryOptions({ queryKey: ['pins'], queryFn: ({ signal }) => identityApi.pins(signal) });
export const passkeysQuery = queryOptions({ queryKey: ['passkeys'], queryFn: ({ signal }) => identityApi.passkeys(signal) });

/** Only below `RequireSession`, which has already loaded the person. */
export const useMe = () => useSuspenseQuery(meQuery).data;

export function useUpdateMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: identityApi.update,
    onSuccess: (me) => client.setQueryData(meQuery.queryKey, me),
  });
}
