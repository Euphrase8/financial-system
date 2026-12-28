import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { fieldLook } from './field-look';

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
          fieldLook,
          'block field-sizing-content max-h-80 min-h-24 w-full min-w-0 resize-none rounded-[min(var(--corner),12px)] px-4 py-3 leading-6 sm:px-3.5 sm:py-2.5 sm:leading-6',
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
