import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './Button';
import type { IconMotion } from './icon-motion';

interface HeaderActionProps extends Omit<ComponentProps<'button'>, 'children'> {
  icon: LucideIcon;
  iconMotion?: IconMotion;
  children: string;
}

/** An action of a page, beside its title. Phones show its icon only, so the title keeps its room. */
export function HeaderAction({ className, children, ...props }: HeaderActionProps) {
  return (
    <Button
      {...props}
      className={cn('max-sm:size-11 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none max-sm:active:bg-sunken max-sm:data-[state=open]:bg-sunken max-sm:[&_svg]:size-5.5', className)}
    >
      <span className="max-sm:sr-only">{children}</span>
    </Button>
  );
}
