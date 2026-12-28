import { cn } from '@/lib/cn';

interface SegmentedProps<Value extends string> {
  /** Names the group for assistive technology. */
  label: string;
  options: { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  /** Takes the whole width, in equal parts. */
  fill?: boolean;
}

/** Two to four short choices of which one is on. */
export function Segmented<Value extends string>({ label, options, value, onChange, fill = false }: SegmentedProps<Value>) {
  return (
    <div role="group" aria-label={label} className={cn('flex rounded-lg bg-sunken p-0.5 print:hidden', fill && 'w-full')}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-9 rounded-md px-3 text-[13px] whitespace-nowrap text-muted transition-colors hover:text-ink sm:h-8',
            fill && 'flex-1 px-1',
            option.value === value && 'bg-surface font-medium text-ink shadow-[0_0_0_1px_var(--line)]',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
