import type { ComponentProps } from 'react';
import { Button } from './Button';
import { useAction } from './use-action';

type ActionButtonProps = Omit<
  Extract<ComponentProps<typeof Button>, { asChild?: false }>,
  'onClick' | 'state' | 'loading' | 'asChild' | 'onError' | 'type'
> & {
  /** Resolve on success. Reject to show the failed state. */
  action: () => Promise<unknown>;
  onError?: (error: unknown) => void;
  onDone?: () => void;
  holdMs?: number;
};

/** A button that runs an async action and shows its progress and result by itself. */
export function ActionButton({ action, onError, onDone, holdMs, ...props }: ActionButtonProps) {
  const { state, run } = useAction(action, { onError, onDone, holdMs });
  return <Button {...props} state={state} onClick={() => void run()} />;
}
