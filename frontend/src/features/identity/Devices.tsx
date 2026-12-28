import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Fingerprint, X } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/shared/States';
import { StatusText } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { SwitchRow } from '@/components/ui/Switch';
import { toast } from '@/components/ui/toast';
import { format } from '@/app/product';
import { setLock, useLockOn } from '@/lib/lock';
import { addPasskey, canUsePasskeys, quickName, quickSignIn } from '@/lib/passkey';
import { identityApi } from './api';
import { PasswordDialog } from './PasswordDialog';
import { devicesQuery, passkeysQuery } from './queries';

interface Row {
  id: string;
  name: string;
  detail: string;
  current?: boolean;
}

interface RemovableListProps {
  rows: Row[];
  /** "Sign out" or "Remove". */
  verb: string;
  consequence: string;
  onRemove: (id: string) => Promise<void>;
}

function RemovableList({ rows, verb, consequence, onRemove }: RemovableListProps) {
  const [removing, setRemoving] = useState<Row>();
  return (
    <>
      <ul className="divide-y divide-line border-y border-line empty:hidden">
        {rows.map((row) => (
          <li key={row.id} className="flex min-h-14 items-center gap-4 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{row.name}</p>
              <p className="text-[13px] text-muted">{row.current ? <StatusText status="active" label="This device" tone="success" /> : row.detail}</p>
            </div>
            {!row.current && <IconButton icon={X} label={`${verb} ${row.name}`} onClick={() => setRemoving(row)} />}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={removing !== undefined}
        onOpenChange={(open) => !open && setRemoving(undefined)}
        title={`${verb} ${removing?.name ?? ''}?`}
        confirmText={verb}
        loadingText="One moment"
        successText="Done"
        onConfirm={async () => {
          if (removing) await onRemove(removing.id);
        }}
      >
        {consequence}
      </ConfirmDialog>
    </>
  );
}

export function Devices() {
  const client = useQueryClient();
  const { data, error, refetch } = useQuery(devicesQuery);
  if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-14" />;
  return (
    <RemovableList
      rows={data.map((device) => ({ ...device, name: device.name || 'Earlier sign-in', detail: `Used ${format.ago(device.last_seen_at)}` }))}
      verb="Sign out"
      consequence="That device must sign in again. Entries it has not sent stay there until then."
      onRemove={async (id) => {
        await identityApi.signOutDevice(id);
        await client.invalidateQueries({ queryKey: devicesQuery.queryKey });
      }}
    />
  );
}

export function Passkeys() {
  const client = useQueryClient();
  const { data, error, refetch } = useQuery(passkeysQuery);
  const [adding, setAdding] = useState(false);
  const locks = useLockOn();
  const refresh = () => client.invalidateQueries({ queryKey: passkeysQuery.queryKey });
  if (!canUsePasskeys()) return <p className="text-muted">{window.isSecureContext ? 'This browser cannot use your fingerprint or face. Try Safari, Chrome or Edge.' : 'Fingerprint and face work only at the secure address of the app, which starts with https.'}</p>;
  if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-14" />;
  return (
    <>
      <p className="mb-4 leading-6 text-muted">Sign in and unlock with your fingerprint, face or device code. The fingerprint never leaves your device.</p>
      <RemovableList
        rows={data.map((key) => ({ id: key.id, name: key.name, detail: key.last_used_at ? `Used ${format.ago(key.last_used_at)}` : `Added ${format.ago(key.created_at)}` }))}
        verb="Remove"
        consequence="It will not open this account any more. You can also remove it from the settings of the device."
        onRemove={async (id) => {
          await identityApi.removePasskey(id);
          if (data.length === 1) {
            setLock(false);
            quickSignIn.forget();
          }
          await refresh();
        }}
      />
      {data.length > 0 && (
        <SwitchRow label="Lock on this device" hint="Ask when the app opens, and after five minutes away" checked={locks} onChange={setLock} />
      )}
      <Button icon={Fingerprint} className="mt-4" onClick={() => setAdding(true)}>
        {data.length > 0 ? 'Add this device' : `Turn on ${quickName()}`}
      </Button>
      <PasswordDialog
        open={adding}
        onOpenChange={setAdding}
        title={`Turn on ${quickName()}`}
        confirmText="Continue"
        onConfirm={async (password) => {
          await addPasskey(password);
          setAdding(false);
          await refresh();
          toast.success('Turned on for this device');
        }}
      >
        Your device then asks for your fingerprint, face or code.
      </PasswordDialog>
    </>
  );
}
