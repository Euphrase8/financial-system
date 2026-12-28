import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { forgetDevice } from '@/lib/device';
import { unlock } from '@/lib/lock';
import { quick } from '@/lib/quick';
import { forgetShared } from '@/lib/shared';
import { identityApi } from './api';
import { useMe } from './queries';

/** Ends the session on the server, then forgets everything this device had loaded. */
export function useSignOut() {
  const { id } = useMe();
  const client = useQueryClient();
  const navigate = useNavigate();
  return useCallback(async () => {
    await identityApi.signOut();
    quick.leave();
    // Leave first: the open page still reads what is about to be forgotten.
    await navigate('/auth/sign-in', { replace: true });
    await client.cancelQueries();
    client.clear();
    await Promise.all([forgetShared(), forgetDevice(id)]);
    unlock();
  }, [client, id, navigate]);
}
