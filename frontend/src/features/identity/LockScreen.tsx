import { useQueryClient } from '@tanstack/react-query';
import { Fingerprint } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/components/ui/use-action';
import { forgetKept, isUnreachable } from '@/lib/device';
import { unlock } from '@/lib/lock';
import { checkOnDevice, signInWithPasskey } from '@/lib/passkey';
import { identityApi } from './api';
import { meQuery } from './queries';

/** Stands in front of the app. It guards against someone holding the phone, not against someone who took it apart. */
export function LockScreen({ userId }: { userId: string }) {
  const client = useQueryClient();
  const [error, setError] = useState<string>();
  const [needsOffline, setNeedsOffline] = useState(!navigator.onLine);
  const { state, run } = useAction(
    async () => {
      setError(undefined);
      if (needsOffline) return checkOnDevice();
      try {
        await signInWithPasskey();
        const me = await identityApi.me();
        if (me.id !== userId) {
          client.clear();
          await forgetKept();
        }
        client.setQueryData(meQuery.queryKey, me);
      } catch (cause) {
        if (!isUnreachable(cause)) throw cause;
        // Safari may want a new press for the second question. The next one goes straight to the device.
        setNeedsOffline(true);
        await checkOnDevice();
      }
    },
    { holdMs: 300, onDone: unlock, onError: (cause) => setError(cause instanceof Error ? cause.message : 'It did not work. Try again.') },
  );
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-6 bg-canvas px-6 text-center">
      <span className="grid size-20 animate-enter place-items-center rounded-full bg-sunken text-accent">
        <Fingerprint aria-hidden size={40} strokeWidth={1.5} />
      </span>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Locked</h1>
        <p className="mt-2 text-muted">Use your fingerprint, face or device code.</p>
      </div>
      <Button variant="primary" size="lg" className="w-64" state={state} loadingText="Checking" successText="Open" onClick={() => void run()}>
        Unlock
      </Button>
      {error && (
        <p role="alert" className="max-w-xs text-sm text-danger">
          {error}
        </p>
      )}
      <Link to="/auth/sign-in" className="text-sm font-medium text-accent hover:text-accent-hover">
        Sign in with your password
      </Link>
    </main>
  );
}
