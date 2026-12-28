import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { waitingStore } from '@/lib/device';
import { useMe } from './queries';
import { useSignOut } from './useSignOut';

/** Signs out, but asks first when entries were not sent yet. Put `question` on the page. */
export function useLeave() {
  const { id } = useMe();
  const signOut = useSignOut();
  const [unsent, setUnsent] = useState(0);
  const leave = async () => {
    const waiting = await waitingStore.all(id).catch(() => []);
    if (waiting.length === 0) return signOut();
    setUnsent(waiting.length);
  };
  const one = unsent === 1;
  const question = (
    <ConfirmDialog
      open={unsent > 0}
      onOpenChange={(open) => !open && setUnsent(0)}
      title="Sign out before sending?"
      confirmText="Sign out"
      loadingText="Signing out"
      successText="Signed out"
      onConfirm={signOut}
    >
      {one ? '1 entry has' : `${unsent} entries have`} not been sent yet. Signing out removes {one ? 'it' : 'them'} from this device. Find {one ? 'it' : 'them'} in Activity.
    </ConfirmDialog>
  );
  return { leave, question };
}
