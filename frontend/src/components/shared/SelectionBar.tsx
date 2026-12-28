import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';

interface SelectionBarProps {
  count: number;
  onClear: () => void;
  /** Actions for the selected records. */
  children: ReactNode;
}

/** Rises from the bottom while records are selected. */
export function SelectionBar({ count, onClear, children }: SelectionBarProps) {
  const open = count > 0;
  // Keeps the last number readable while the bar leaves.
  const [shown, setShown] = useState(count);
  if (open && shown !== count) setShown(count);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div
        role="region"
        aria-label="Selected records"
        inert={!open}
        className={cn(
          'pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-line bg-surface py-2 pr-2 pl-4 shadow-float transition-[opacity,translate] duration-300 ease-out-expo',
          !open && 'pointer-events-none translate-y-6 opacity-0',
        )}
      >
        <p role="status" className="mr-2 text-[13px] font-medium tabular-nums">
          {shown} selected
        </p>
        {children}
        <IconButton icon={X} label="Clear selection" motion="turn" onClick={onClear} />
      </div>
    </div>
  );
}
