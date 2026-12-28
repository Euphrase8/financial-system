import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { forgetShared } from '@/lib/shared';
import { identityApi } from './api';

/** Ends the session on the server, then forgets everything this device had loaded. */
export function useSignOut() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return useCallback(async () => {
    await identityApi.signOut();
    // Leave first: the open page still reads what is about to be forgotten.
    await navigate('/auth/sign-in', { replace: true });
    client.clear();
    await forgetShared();
  }, [client, navigate]);
}
