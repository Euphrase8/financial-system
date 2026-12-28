import * as Radix from '@radix-ui/react-popover';
import { ChevronDown, X, type LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { fieldLook } from './field-look';
import type { ControlProps } from './FormField';

/** What every picker accepts. Spread the `control` from FormField, or give `aria-label`. */
export interface PickerControl extends Partial<ControlProps> {
  'aria-label'?: string;
  disabled?: boolean;
  className?: string;
}

interface PickerProps {
  control: PickerControl;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  popup: 'listbox' | 'dialog';
  /** Undefined shows the placeholder. */
  text?: ReactNode;
  placeholder: string;
  icon?: LucideIcon;
  onClear?: () => void;
  /** The element marked `data-autofocus` receives focus on opening. */
  children: ReactNode;
  popupClassName?: string;
}

/** The field and floating panel shared by Select, DatePicker and TimePicker. */
export function Picker({
  control,
  open,
  onOpenChange,
  popup,
  text,
  placeholder,
  icon: Icon,
  onClear,
  children,
  popupClassName,
}: PickerProps) {
  const panel = useId();
  const { className, disabled, ...aria } = control;
  const clearable = onClear && text !== undefined && !disabled;
  return (
    // Modal, so the panel scrolls and traps focus correctly inside a dialog.
    <Radix.Root modal open={open} onOpenChange={onOpenChange}>
      <div className={cn('relative w-full', className)}>
        <Radix.Trigger asChild>
          <button
            type="button"
            role="combobox"
            aria-haspopup={popup}
            aria-expanded={open}
            aria-controls={open ? panel : undefined}
            disabled={disabled}
            className={cn(
              fieldLook,
              'flex h-13 w-full min-w-0 items-center gap-2.5 pr-10 pl-4 text-left data-[state=open]:border-accent data-[state=open]:bg-surface data-[state=open]:shadow-field sm:h-11 sm:pl-3.5',
              clearable && 'pr-16',
            )}
            {...aria}
          >
            {Icon && <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-muted" />}
            <span className={cn('min-w-0 flex-1 truncate', text === undefined && 'text-muted')}>{text ?? placeholder}</span>
          </button>
        </Radix.Trigger>
        {clearable && (
          <button
            type="button"
            aria-label="Clear"
            title="Clear"
            onClick={onClear}
            className="absolute inset-y-0 right-8 grid w-7 animate-fade-in place-items-center text-muted transition-colors hover:text-ink"
          >
            <X aria-hidden size={14} strokeWidth={2} />
          </button>
        )}
        <ChevronDown
          aria-hidden
          size={16}
          strokeWidth={1.75}
          className={cn(
            'pointer-events-none absolute inset-y-0 right-3 my-auto text-muted transition-transform duration-200 ease-out',
            open && 'rotate-180',
          )}
        />
      </div>
      <Radix.Portal>
        <Radix.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          aria-label={popup === 'dialog' ? (aria['aria-label'] ?? placeholder) : undefined}
          role={popup === 'dialog' ? 'dialog' : 'presentation'}
          data-phone-sheet={popup === 'dialog' || undefined}
          onOpenAutoFocus={(event) => {
            const target = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-autofocus]');
            if (!target) return;
            event.preventDefault();
            target.focus();
          }}
          className={cn(
            'z-[60] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-2xl border border-line bg-surface text-sm text-ink shadow-float outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in',
            popupClassName,
          )}
        >
          <div
            id={panel}
            className={cn(
              'max-h-(--radix-popover-content-available-height) overflow-y-auto',
              popup === 'dialog' && 'max-sm:max-h-[calc(100dvh-24px)]',
            )}
          >
            {children}
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
