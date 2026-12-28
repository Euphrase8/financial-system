import * as Radix from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { overlay } from './Dialog';
import { IconButton } from './IconButton';

/** A panel made for typing marks its first field with `data-autofocus`. */
function focusMarked(event: Event) {
  const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-autofocus]');
  if (!field) return;
  event.preventDefault();
  field.focus();
}

interface SidePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  /** Actions that stay in view while the content scrolls. */
  footer?: ReactNode;
  wide?: boolean;
}

/** Detail or filters beside the list they belong to. Fills the screen on a phone. */
export function SidePanel({ open, onOpenChange, title, children, footer, wide = false }: SidePanelProps) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className={overlay} />
        <Radix.Content
          aria-describedby={undefined}
          onOpenAutoFocus={focusMarked}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-surface text-sm text-ink shadow-float outline-none data-[state=closed]:animate-panel-out data-[state=open]:animate-panel-in',
            wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
          )}
        >
          <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line pr-2 pl-4 sm:pr-4 sm:pl-6">
            <Radix.Title className="truncate text-base font-semibold">{title}</Radix.Title>
            <Radix.Close asChild>
              <IconButton icon={X} label="Close" motion="turn" />
            </Radix.Close>
          </header>
          <div className="scroll-y min-h-0 flex-1 px-4 py-6 sm:px-6">{children}</div>
          {footer && <footer className="flex shrink-0 justify-end gap-2 border-t border-line px-4 py-3 sm:px-6">{footer}</footer>}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
