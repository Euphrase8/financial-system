import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { messageFor } from '@/features/auth/api';
import { ApiError } from '@/lib/api';

interface PasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  confirmText: string;
  onConfirm: (password: string) => Promise<void>;
}

/** Asks for the password before a change that opens or guards the account. */
export function PasswordDialog({ open, onOpenChange, title, children, ...form }: PasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      <PasswordStep {...form}>{children}</PasswordStep>
    </Dialog>
  );
}

export function PasswordStep({ children, confirmText, onConfirm }: Pick<PasswordDialogProps, 'children' | 'confirmText' | 'onConfirm'>) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!password) return setError('Enter your password');
    setBusy(true);
    setError(undefined);
    try {
      await onConfirm(password);
    } catch (cause) {
      const known = cause instanceof ApiError ? cause.fields.password || messageFor(cause) : cause instanceof Error ? cause.message : messageFor(cause);
      setError(known);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className="leading-6 text-muted">{children}</p>
      <FormField label="Your password" error={error}>
        {(control) => <PasswordInput {...control} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />}
      </FormField>
      <Button type="submit" variant="primary" loading={busy} loadingText="Checking" className="justify-self-end">
        {confirmText}
      </Button>
    </form>
  );
}
