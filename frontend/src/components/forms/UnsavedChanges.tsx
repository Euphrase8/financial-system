import * as Alert from '@radix-ui/react-alert-dialog';
import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { Button, type ButtonState } from '@/components/ui/Button';
import { overlay, panel } from '@/components/ui/Dialog';
import { cn } from '@/lib/cn';

/** Asks before a link, Back or closing the tab throws work away. Needs a data router. */
export function UnsavedChanges({ when }: { when: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!when) return;
    // The browser shows its own words here. They cannot be changed.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [when]);

  return (
    <Alert.Root open={blocker.state === 'blocked'} onOpenChange={(open) => !open && blocker.reset?.()}>
      <Alert.Portal>
        <Alert.Overlay className={overlay} />
        <Alert.Content className={panel}>
          <Alert.Title className="text-base font-semibold">Leave without saving?</Alert.Title>
          <Alert.Description className="mt-2 leading-6 text-muted">
            The changes on this page will be lost.
          </Alert.Description>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="danger" onClick={() => blocker.proceed?.()}>
              Leave
            </Button>
            <Alert.Cancel asChild>
              <Button variant="primary">Keep editing</Button>
            </Alert.Cancel>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  );
}

interface SaveBarProps {
  /** How many values differ from the saved ones. */
  changes: number;
  state: ButtonState;
  error?: string;
  onSave: () => void;
  onDiscard: () => void;
}

/** Stays at the foot of a settings page while something is not saved. */
export function SaveBar({ changes, state, error, onSave, onDiscard }: SaveBarProps) {
  const open = changes > 0 || state !== 'idle';
  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      inert={!open}
      className={cn(
        'sticky bottom-0 z-10 mt-8 flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line bg-canvas py-3 transition-[opacity,translate] duration-300 ease-out-expo',
        !open && 'translate-y-4 opacity-0',
      )}
    >
      <p role="status" className={cn('text-[13px]', error ? 'text-danger' : 'text-muted')}>
        {error ?? (changes > 0 && `${changes} unsaved ${changes === 1 ? 'change' : 'changes'}`)}
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" disabled={state !== 'idle'} onClick={onDiscard}>
          Discard
        </Button>
        <Button variant="primary" state={state} loadingText="Saving" successText="Saved" errorText="Not saved" onClick={onSave}>
          Save
        </Button>
      </div>
    </div>
  );
}
