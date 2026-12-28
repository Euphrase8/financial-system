import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface RadioOption<T extends string> {
  value: T;
  label: string;
  hint?: ReactNode;
  disabled?: boolean;
}

interface RadioGroupProps<T extends string> {
  /** The question. Shown above the choices. */
  label: string;
  hideLabel?: boolean;
  options: RadioOption<T>[];
  value?: T;
  onChange: (value: T) => void;
  /** Cards suit two to four choices that need a line of explanation. */
  look?: 'list' | 'inline' | 'cards';
  error?: string;
  className?: string;
}

/** Native radios, so arrow keys and forms work as everyone expects. */
export function RadioGroup<T extends string>({
  label,
  hideLabel = false,
  options,
  value,
  onChange,
  look = 'list',
  error,
  className,
}: RadioGroupProps<T>) {
  const name = useId();
  const cards = look === 'cards';
  return (
    <fieldset className={cn('min-w-0', className)} aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={cn('mb-1.5 text-[13px] font-medium', hideLabel && 'sr-only')}>{label}</legend>
      <div
        className={cn(
          look === 'list' && 'grid',
          look === 'inline' && 'flex flex-wrap gap-x-6',
          cards && 'grid gap-2 sm:auto-cols-fr sm:grid-flow-col',
        )}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'group/radio flex cursor-pointer gap-2.5 has-disabled:cursor-default has-disabled:opacity-50',
              cards
                ? 'rounded-control border border-field-line bg-field p-4 transition-[border-color,box-shadow,background-color] duration-150 hover:border-control has-checked:border-accent has-checked:bg-accent/6 has-checked:shadow-[0_0_0_1px_var(--accent)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent'
                : 'min-h-11 items-center sm:min-h-8',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
              className={cn(
                'relative size-5 shrink-0 appearance-none rounded-full border border-control bg-surface transition-colors duration-150 group-hover/radio:border-accent before:absolute before:inset-0 before:m-auto before:size-2 before:scale-0 before:rounded-full before:bg-accent-ink before:transition-transform before:duration-200 before:ease-out-expo checked:border-accent checked:bg-accent checked:before:scale-100',
                cards && 'outline-none',
              )}
            />
            <span className="min-w-0">
              <span className={cn('block', cards && 'font-medium')}>{option.label}</span>
              {option.hint && <span className="mt-0.5 block text-[13px] leading-5 text-muted">{option.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
