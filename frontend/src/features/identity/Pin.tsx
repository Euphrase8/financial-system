import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { SwitchRow } from '@/components/ui/Switch';
import { toast } from '@/components/ui/toast';
import { format } from '@/app/product';
import { PinSetup } from '@/features/auth/PinSetup';
import { setLock, useLockOn } from '@/lib/lock';
import { canOpenQuickly, knownPerson, quick, useKnown } from '@/lib/quick';
import { identityApi } from './api';
import { RemovableList } from './Devices';
import { PasswordDialog } from './PasswordDialog';
import { pinsQuery, useMe } from './queries';

/** The app's own PIN on each device. */
export function Pin() {
  const me = useMe();
  const client = useQueryClient();
  const { data, error, refetch } = useQuery(pinsQuery);
  const [choosing, setChoosing] = useState(false);
  const [pin, setPin] = useState<string>();
  if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-14" />;
  const here = data.some(({ current }) => current);
  const refresh = () => client.invalidateQueries({ queryKey: pinsQuery.queryKey });
  return (
    <>
      <p className="mb-4 leading-6 text-muted">Four digits open the app on this device. Do not use the PIN of your bank or mobile money.</p>
      <RemovableList
        rows={data.map((one) => ({
          id: one.id,
          name: one.name,
          detail: one.current ? 'This device' : one.last_used_at ? `Used ${format.ago(one.last_used_at)}` : `Set ${format.ago(one.created_at)}`,
        }))}
        verb="Remove PIN of"
        confirmText="Remove"
        consequence="That device then needs your password to sign in."
        onRemove={async (id) => {
          await identityApi.removePin(id);
          if (data.find((one) => one.id === id)?.current) {
            await quick.pinEnded();
            if (!canOpenQuickly(knownPerson())) setLock(false);
          }
          await refresh();
        }}
      />
      <Button icon={KeyRound} className="mt-4" onClick={() => setChoosing(true)}>
        {here ? 'Change PIN' : 'Set a PIN'}
      </Button>
      {choosing && (
        <PinSetup
          skipText="Cancel"
          onSkip={() => setChoosing(false)}
          onPin={async (next) => {
            setChoosing(false);
            setPin(next);
          }}
        />
      )}
      <PasswordDialog
        open={pin !== undefined}
        onOpenChange={(open) => !open && setPin(undefined)}
        title="Confirm it is you"
        confirmText="Save PIN"
        onConfirm={async (password) => {
          await quick.setPin(me, password, pin ?? '');
          setPin(undefined);
          await refresh();
          toast.success('PIN saved');
        }}
      >
        Your password protects this change.
      </PasswordDialog>
    </>
  );
}

/** Shown once this device has something to unlock with. */
export function LockSwitch() {
  const known = useKnown();
  const locks = useLockOn();
  if (!canOpenQuickly(known) && !locks) return null;
  return <SwitchRow label="Lock on this device" hint="Ask when the app opens, and after five minutes away" checked={locks} onChange={setLock} />;
}
