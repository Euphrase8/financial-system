import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

type TextareaProps = Omit<ComponentProps<'textarea'>, 'ref'> & { ref?: (element: HTMLTextAreaElement | null) => void };

/** Grows with its text. With `maxLength` it counts down near the limit. */
export function Textarea({ className, maxLength, onChange, ref, ...props }: TextareaProps) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const [length, setLength] = useState(0);
  // Covers text set from outside: defaults, resets and a cleared composer.
  useEffect(() => {
    setLength(inner.current?.value.length ?? 0);
  }, [props.value]);

  const left = maxLength === undefined ? undefined : maxLength - length;
  const near = left !== undefined && maxLength !== undefined && left <= maxLength * 0.2;

  return (
    <div className="relative">
      <textarea
        ref={(element) => {
          inner.current = element;
          ref?.(element);
        }}
        maxLength={maxLength}
        onChange={(event) => {
          setLength(event.target.value.length);
          onChange?.(event);
        }}
        className={cn(
          'block field-sizing-content max-h-80 min-h-24 w-full min-w-0 resize-none rounded-[min(var(--corner),12px)] border border-control bg-surface px-3 py-2.5 text-base leading-6 placeholder:text-muted disabled:opacity-50 aria-invalid:border-danger sm:py-2 sm:text-sm',
          near && 'pb-7 sm:pb-7',
          className,
        )}
        {...props}
      />
      {near && (
        <span
          role="status"
          aria-label={`${left} characters left`}
          className={cn(
            'pointer-events-none absolute right-3 bottom-2 animate-fade-in text-xs tabular-nums',
            left === 0 ? 'text-danger' : 'text-muted',
          )}
        >
          {left}
        </span>
      )}
    </div>
  );
}
