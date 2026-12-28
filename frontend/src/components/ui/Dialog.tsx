import * as Alert from '@radix-ui/react-alert-dialog';
import * as Radix from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { useAction } from './use-action';

export const overlay =
  'fixed inset-0 z-40 bg-brand/40 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in';
export const panel =
  'fixed inset-x-3 top-3 z-50 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-md overflow-y-auto rounded-lg border border-line bg-surface p-6 text-sm text-ink shadow-float outline-none data-[state=closed]:animate-drop-out data-[state=open]:animate-drop-in sm:top-6 sm:max-h-[calc(100dvh-3rem)] sm:p-6';

/** Forms start in their first field instead of on the close button. */
function focusFirstField(event: Event) {
  const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(
    'input:not([type=hidden]):enabled, select:enabled, textarea:enabled',
  );
  if (!field) return;
  event.preventDefault();
  field.focus();
}

/** Opens from the top edge, where the eye already is, and leaves the page readable below. */
interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}

export function Dialog({ open, onOpenChange, title, children }: DialogProps) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className={overlay} />
        <Radix.Content aria-describedby={undefined} onOpenAutoFocus={focusFirstField} className={panel}>
          <div className="mb-6 flex items-center justify-between gap-4">
            <Radix.Title className="text-base font-semibold">{title}</Radix.Title>
            <Radix.Close asChild>
              <IconButton icon={X} label="Close" motion="turn" className="-mr-2" />
            </Radix.Close>
          </div>
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Names the object: "Delete order 1042?" */
  title: string;
  /** States the consequence. */
  children: ReactNode;
  confirmText: string;
  /** Needed when the action itself is called Cancel. */
  dismissText?: string;
  loadingText: string;
  successText: string;
  onConfirm: () => Promise<unknown>;
  /** Something to fill in first, such as a password. */
  field?: ReactNode;
}

/** Stays open until the action succeeds, and keeps the reason in view when it fails. */
export function ConfirmDialog({ open, onOpenChange, ...content }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Alert.Root open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <Alert.Portal>
        <Alert.Overlay className={overlay} />
        <Alert.Content className={panel}>
          <ConfirmContent {...content} onBusyChange={setBusy} onClose={() => onOpenChange(false)} />
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  );
}

interface ConfirmContentProps extends Omit<ConfirmDialogProps, 'open' | 'onOpenChange'> {
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}

function ConfirmContent({
  title,
  children,
  confirmText,
  dismissText = 'Cancel',
  loadingText,
  successText,
  onConfirm,
  field,
  onBusyChange,
  onClose,
}: ConfirmContentProps) {
  const [error, setError] = useState<string>();
  const { state, run } = useAction(
    async () => {
      setError(undefined);
      onBusyChange(true);
      try {
        await onConfirm();
      } finally {
        onBusyChange(false);
      }
    },
    {
      holdMs: 700,
      onDone: onClose,
      onError: (cause) => setError(cause instanceof Error ? cause.message : 'It did not work. Try again.'),
    },
  );
  return (
    <>
      <Alert.Title className="text-base font-semibold">{title}</Alert.Title>
      <Alert.Description className="mt-2 leading-6 text-muted">{children}</Alert.Description>
      {field && <div className="mt-4">{field}</div>}
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Alert.Cancel asChild>
          <Button>{dismissText}</Button>
        </Alert.Cancel>
        <Button
          variant="destructive"
          state={state}
          loadingText={loadingText}
          successText={successText}
          onClick={() => void run()}
        >
          {confirmText}
        </Button>
      </div>
    </>
  );
}
