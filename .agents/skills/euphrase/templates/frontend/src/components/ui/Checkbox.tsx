import { useEffect, useRef, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type' | 'checked' | 'ref'> {
  checked: boolean | 'mixed';
}

/** A native checkbox with a drawn tick. Give it a label or `aria-label`. */
export function Checkbox({ checked, className, ...props }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);
  const mixed = checked === 'mixed';

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = mixed;
  }, [mixed]);

  return (
    <span className={cn('relative inline-grid size-4 shrink-0 align-middle', className)}>
      <input
        ref={ref}
        type="checkbox"
        checked={checked === true}
        className="peer size-4 cursor-pointer appearance-none rounded-sm border border-control bg-surface transition-colors duration-150 after:absolute after:-inset-3 checked:border-accent checked:bg-accent indeterminate:border-accent indeterminate:bg-accent hover:border-accent disabled:cursor-default disabled:opacity-50"
        {...props}
      />
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        fill="none"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute inset-0 stroke-accent-ink"
      >
        <path
          d={mixed ? 'M4.5 8h7' : 'M4 8.5l2.75 2.75L12 5.5'}
          pathLength={1}
          strokeDasharray={1}
          className={cn(
            'transition-[stroke-dashoffset] duration-200 ease-out',
            checked ? '[stroke-dashoffset:0]' : 'opacity-0 [stroke-dashoffset:1]',
          )}
        />
      </svg>
    </span>
  );
}
