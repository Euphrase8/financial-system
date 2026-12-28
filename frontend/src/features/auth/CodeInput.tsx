import { useEffect, useRef } from 'react';
import { FormField } from '@/components/ui/FormField';
import { cn } from '@/lib/cn';

export const CODE_LENGTH = 6;

interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  accepted?: boolean;
  disabled?: boolean;
}

/** One real field drawn as six cells, so paste, SMS autofill and screen readers work. */
export function CodeInput({ value, onChange, error, accepted = false, disabled }: CodeInputProps) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled) input.current?.focus();
  }, [disabled]);

  return (
    <FormField label="Verification code" error={error}>
      {(control) => (
        <div className={cn('group relative', error && 'animate-shake')}>
          <input
            {...control}
            ref={input}
            value={value}
            readOnly={disabled}
            onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
            inputMode="numeric"
            autoComplete="one-time-code"
            className="absolute inset-0 z-10 size-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
          />
          <div aria-hidden className="grid grid-cols-6 gap-2">
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <span
                key={index}
                className={cn(
                  'grid h-14 place-items-center rounded-control border border-field-line bg-field text-xl font-semibold tabular-nums transition-[border-color,box-shadow]',
                  index === Math.min(value.length, CODE_LENGTH - 1) &&
                    'group-focus-within:border-accent group-focus-within:bg-surface group-focus-within:shadow-field',
                  error && 'border-danger',
                  accepted && 'border-success text-success',
                )}
              >
                {value[index] && (
                  <span key={value[index]} className="animate-step">
                    {value[index]}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </FormField>
  );
}
