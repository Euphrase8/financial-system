import { LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { iconMotion, type IconMotion } from './icon-motion';

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children' | 'aria-label'> {
  icon: LucideIcon;
  /** Required: the accessible name, also shown as the native tooltip. */
  label: string;
  motion?: IconMotion;
  loading?: boolean;
}

export function IconButton({
  icon: Icon,
  label,
  motion,
  loading = false,
  className,
  onClick,
  ...props
}: IconButtonProps) {
  const Shown = loading ? LoaderCircle : Icon;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={loading ? undefined : onClick}
      className={cn(
        'group/control inline-flex size-11 items-center justify-center rounded-[10px] text-muted transition-[color,background-color,scale] duration-150 ease-out hover:bg-sunken hover:text-ink active:scale-[0.92] disabled:pointer-events-none disabled:opacity-40 data-[state=open]:bg-sunken data-[state=open]:text-ink motion-reduce:active:scale-100 sm:size-9',
        className,
      )}
      {...props}
    >
      <Shown
        aria-hidden
        size={16}
        strokeWidth={1.75}
        className={cn(loading ? 'animate-spin' : motion && iconMotion[motion])}
      />
    </button>
  );
}
