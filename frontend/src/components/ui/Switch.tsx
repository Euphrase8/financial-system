import { LoaderCircle } from 'lucide-react';
import { useId, type ReactNode } from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** While the change is being saved. */
  loading?: boolean;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

/** For settings that apply at once. Inside a form with a Save button, use a Checkbox. */
export function Switch({ checked, onChange, loading = false, disabled, ...props }: SwitchProps) {
  return (
    <span className="relative inline-flex h-7 w-12 shrink-0">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        aria-checked={checked}
        disabled={disabled}
        aria-busy={loading || undefined}
        onChange={(event) => !loading && onChange(event.target.checked)}
        className="peer size-full cursor-pointer appearance-none rounded-full bg-control transition-colors duration-200 after:absolute after:-inset-3 checked:bg-accent disabled:cursor-default disabled:opacity-50"
        {...props}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-0.5 left-0.5 grid size-6 place-items-center rounded-full bg-white text-zinc-500 shadow-quiet transition-[translate,width] duration-250 ease-out-expo peer-checked:translate-x-5 peer-active:w-7 peer-checked:peer-active:translate-x-4"
      >
        {loading && <LoaderCircle size={12} strokeWidth={2.5} className="animate-spin" />}
      </span>
    </span>
  );
}

interface SwitchRowProps extends Omit<SwitchProps, 'id' | 'aria-label' | 'aria-describedby'> {
  label: string;
  hint?: ReactNode;
}

/** A setting: its name on the left, the switch on the right. */
export function SwitchRow({ label, hint, ...props }: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line py-3.5 last:border-b-0">
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer font-medium">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="mt-0.5 text-[13px] leading-5 text-muted">
            {hint}
          </p>
        )}
      </div>
      <Switch id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
    </div>
  );
}
