import * as Radix from '@radix-ui/react-dialog';
import { useRef, type PointerEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { overlay } from './Dialog';

interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Hides the title where the content already says it. */
  hideTitle?: boolean;
  children: ReactNode;
}

const CLOSE = 'transform 240ms cubic-bezier(0.32, 0.72, 0, 1)';

/** Rises from the bottom edge. Pull its top down, press beside it, or press Escape to close it. */
export function BottomSheet({ open, onOpenChange, title, hideTitle = false, children }: BottomSheetProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ from: number; at: number; time: number; speed: number } | undefined>(undefined);

  const start = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { from: event.clientY, at: event.clientY, time: event.timeStamp, speed: 0 };
    if (sheet.current) {
      sheet.current.style.animation = 'none';
      sheet.current.style.transition = 'none';
    }
  };
  const move = (event: PointerEvent) => {
    const now = drag.current;
    if (!now || !sheet.current) return;
    const passed = event.timeStamp - now.time;
    if (passed > 0) now.speed = (event.clientY - now.at) / passed;
    now.at = event.clientY;
    now.time = event.timeStamp;
    const by = event.clientY - now.from;
    // Upwards there is nothing more, so it resists.
    sheet.current.style.transform = `translateY(${by > 0 ? by : by / 6}px)`;
  };
  const end = () => {
    const now = drag.current;
    const element = sheet.current;
    drag.current = undefined;
    if (!now || !element) return;
    const by = now.at - now.from;
    element.style.transition = CLOSE;
    // A flick counts for where it was going, not only for how far it came.
    if (by > 0 && by + now.speed * 180 > element.offsetHeight / 3) {
      element.style.transform = 'translateY(100%)';
      setTimeout(() => onOpenChange(false), 200);
    } else element.style.transform = 'none';
  };

  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className={cn(overlay, 'backdrop-blur-[2px]')} />
        <Radix.Content
          ref={sheet}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            sheet.current?.focus();
          }}
          tabIndex={-1}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] max-w-lg flex-col rounded-t-2xl bg-surface text-sm text-ink shadow-float outline-none data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in"
        >
          <div onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className="shrink-0 cursor-grab touch-none px-4 pt-2.5 pb-3 active:cursor-grabbing">
            <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-control/40" />
            <Radix.Title className={hideTitle ? 'sr-only' : 'pt-4 text-lg font-semibold'}>{title}</Radix.Title>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
