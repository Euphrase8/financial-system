import { useState } from 'react';
import { newId } from '@/lib/id';

/** One side panel that opens for different things. Each opening has its own ID, so a retry saves once. */
export function usePanel<T>() {
  const [shown, setShown] = useState<{ clientId: string; value: T }>();
  const [open, setOpen] = useState(false);
  return {
    shown,
    open,
    onOpenChange: setOpen,
    show: (value: T) => {
      setShown({ clientId: newId(), value });
      setOpen(true);
    },
  };
}
