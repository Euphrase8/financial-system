import { useQueryClient } from '@tanstack/react-query';
import { Download, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { messageFor } from '@/features/auth/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { useParts } from '@/components/shared/PageParts';
import { StatusText } from '@/components/shared/StatusText';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { RadioGroup } from '@/components/ui/Radio';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { download } from '@/lib/csv';
import { forgetDevice, waitingStore } from '@/lib/device';
import { unlock } from '@/lib/lock';
import { forgetPerson } from '@/lib/quick';
import { forgetShared } from '@/lib/shared';
import { setTheme, useTheme } from '@/lib/theme';
import { identityApi } from './api';
import { Devices, Passkeys } from './Devices';
import { MoneySettings } from './MoneySettings';
import { PasswordForm } from './PasswordForm';
import { LockSwitch, Pin } from './Pin';
import { useMe } from './queries';
import { TwoStep } from './TwoStep';
import { useSignOut } from './useSignOut';

function Section({ title, className, children }: { title: string; className: string; children: ReactNode }) {
  return (
    <section className={cn('grid gap-4 border-b border-line py-8 last:border-b-0 md:grid-cols-[200px_minmax(0,420px)] md:gap-12', className)}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const parts = [
  { value: 'money' as const, label: 'Money' },
  { value: 'security' as const, label: 'Security' },
  { value: 'account' as const, label: 'Account' },
];

export function SettingsPage() {
  const { bar, only } = useParts(parts, 'money');
  const me = useMe();
  const theme = useTheme();
  const signOut = useSignOut();
  const [deleting, setDeleting] = useState(false);
  const [unsent, setUnsent] = useState(0);
  const leave = async () => {
    const waiting = await waitingStore.all(me.id).catch(() => []);
    if (waiting.length === 0) return signOut();
    setUnsent(waiting.length);
  };

  const exportAll = async () => {
    const file = await identityApi.exportAll();
    download('my-finance.json', JSON.stringify(file, null, 2), 'application/json');
  };
  const fail = (error: unknown) => void toast.error(messageFor(error));

  return (
    <>
      <PageHeader title="Settings" />
      {bar}
      <div className="px-4 pb-6 sm:px-6">
        <Section title="You and your money" className={only('money')}>
          <MoneySettings me={me} />
        </Section>
        <Section title="Theme" className={only('account')}>
          <RadioGroup
            label="Theme"
            hideLabel
            look="cards"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'Device' },
            ]}
          />
        </Section>
        <Section title="Password" className={only('security')}>
          <PasswordForm email={me.email} />
        </Section>
        <Section title="Two-step sign-in" className={only('security')}>
          <TwoStep />
        </Section>
        <Section title="PIN" className={only('security')}>
          <Pin />
        </Section>
        <Section title="Fingerprint and face" className={only('security')}>
          <Passkeys />
          <LockSwitch />
        </Section>
        <Section title="Signed-in devices" className={only('security')}>
          <Devices />
        </Section>
        <Section title="Your account" className={only('account')}>
          <p className="truncate text-muted">{me.email}</p>
          <div className="mb-4 flex min-h-9 flex-wrap items-center gap-x-4">
            <StatusText status={me.email_verified ? 'confirmed' : 'not_confirmed'} tone={me.email_verified ? 'success' : 'warning'} />
            {!me.email_verified && (
              <ActionButton variant="ghost" size="sm" action={identityApi.sendVerification} onError={fail} loadingText="Sending" successText="Sent" holdMs={3000}>
                Send the link again
              </ActionButton>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionButton icon={Download} iconMotion="down" action={exportAll} onError={fail} loadingText="Exporting" successText="Exported">
              Export my data
            </ActionButton>
            <ActionButton icon={LogOut} iconMotion="forward" action={leave} onError={fail} holdMs={0} loadingText="Signing out">
              Sign out
            </ActionButton>
          </div>
          <Button variant="ghost" className="mt-6 -ml-3.5 text-danger" onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </Section>
      </div>
      <DeleteAccount open={deleting} onOpenChange={setDeleting} />
      <ConfirmDialog
        open={unsent > 0}
        onOpenChange={(open) => !open && setUnsent(0)}
        title="Sign out before sending?"
        confirmText="Sign out"
        loadingText="Signing out"
        successText="Signed out"
        onConfirm={signOut}
      >
        {unsent === 1 ? '1 entry has' : `${unsent} entries have`} not been sent yet. Signing out removes {unsent === 1 ? 'it' : 'them'} from this device. Find {unsent === 1 ? 'it' : 'them'} in Activity.
      </ConfirmDialog>
    </>
  );
}

function DeleteAccount({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { id } = useMe();
  const [password, setPassword] = useState('');
  const change = (next: boolean) => {
    if (!next) setPassword('');
    onOpenChange(next);
  };
  const remove = async () => {
    if (!password) throw new Error('Enter your password');
    await identityApi.remove(password).catch((error: unknown) => {
      throw new Error((error instanceof ApiError && error.fields.password) || messageFor(error));
    });
    await navigate('/auth/sign-in', { replace: true });
    client.clear();
    await Promise.all([forgetShared(), forgetDevice(id), forgetPerson().catch(() => undefined)]);
    unlock();
    toast.success('Account deleted');
  };
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={change}
      title="Delete your account?"
      confirmText="Delete everything"
      loadingText="Deleting"
      successText="Deleted"
      onConfirm={remove}
      field={
        <FormField label="Your password">
          {(control) => (
            <PasswordInput {...control} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          )}
        </FormField>
      }
    >
      Every account and entry is removed from the system at once. This cannot be undone, so export your data first.
    </ConfirmDialog>
  );
}
