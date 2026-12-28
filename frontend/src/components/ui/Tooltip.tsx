import * as Radix from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';

interface TooltipProps {
  text: ReactNode;
  /** A button or link. Text alone cannot receive keyboard focus. */
  children: ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
}

/** A short extra fact. Touch screens have no hover, so never hide anything essential here. */
export function Tooltip({ text, children, side = 'top' }: TooltipProps) {
  return (
    <Radix.Provider delayDuration={300}>
      <Radix.Root>
        <Radix.Trigger asChild>{children}</Radix.Trigger>
        <Radix.Portal>
          <Radix.Content
            side={side}
            sideOffset={6}
            collisionPadding={8}
            className="z-[70] max-w-64 origin-(--radix-tooltip-content-transform-origin) animate-pop-in rounded-md bg-ink px-2.5 py-1.5 text-xs leading-4 text-surface"
          >
            {text}
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>
    </Radix.Provider>
  );
}
