import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { CircleAlert, LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { cn } from '@/lib/cn';
import { iconMotion, type IconMotion } from './icon-motion';

export type ButtonState = 'idle' | 'loading' | 'success' | 'error';

const button = cva(
  'group/control relative inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-sm font-semibold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:active:scale-100',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-ink shadow-button hover:bg-primary-hover',
        secondary: 'border border-field-line bg-surface text-ink shadow-quiet hover:border-control hover:bg-sunken',
        /** Approve, pay, confirm. */
        positive: 'bg-success text-status-ink shadow-quiet hover:bg-success/90',
        ghost: 'text-ink hover:bg-sunken',
        danger: 'bg-danger/8 text-danger hover:bg-danger/14',
        destructive: 'bg-danger text-status-ink shadow-quiet hover:bg-danger/90',
      },
      size: { sm: 'h-9 rounded-[10px] px-3 sm:h-8', md: 'h-11 px-4 sm:h-10', lg: 'h-13 px-5 text-base sm:h-12 sm:text-[15px]' },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

interface ActionProps {
  asChild?: false;
  icon?: LucideIcon;
  iconEnd?: LucideIcon;
  iconMotion?: IconMotion;
  /** Shorthand for `state="loading"`. */
  loading?: boolean;
  state?: ButtonState;
  /** Moves while loading, in place of the ring. */
  busyIcon?: ReactNode;
  /** What is happening: "Saving". Without it only the indicator shows. */
  loadingText?: string;
  /** What happened: "Saved". */
  successText?: string;
  errorText?: string;
}

interface LinkProps {
  asChild: true;
}

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof button> & (ActionProps | LinkProps);

/**
 * Moves through idle, loading, success and error. Every label shares one cell,
 * so the width is fixed from the start and nothing around the button shifts.
 */
export function Button(props: ButtonProps) {
  if (props.asChild) {
    const { asChild: _, variant, size, className, ...rest } = props;
    return <Slot className={cn(button({ variant, size }), className)} {...rest} />;
  }
  const { asChild: _, ...rest } = props;
  return <ActionableButton {...rest} />;
}

function ActionableButton({
  variant,
  size,
  icon: Icon,
  iconEnd: IconEnd,
  iconMotion: motion,
  loading = false,
  state = loading ? 'loading' : 'idle',
  busyIcon,
  loadingText,
  successText,
  errorText,
  className,
  children,
  onClick,
  type = 'button',
  ...props
}: ComponentProps<'button'> & VariantProps<typeof button> & Omit<ActionProps, 'asChild'>) {
  const busy = state !== 'idle';
  const filled = variant === 'primary' || variant === 'positive' || variant === 'destructive';
  const glyph = { 'aria-hidden': true, size: size === 'lg' ? 18 : 16, strokeWidth: 1.75 } as const;
  const moving = cn('shrink-0', motion && iconMotion[motion]);

  // Stays focusable while busy. `disabled` would drop keyboard focus to the page.
  const guard = (event: MouseEvent<HTMLButtonElement>) => {
    if (busy) event.preventDefault();
    else onClick?.(event);
  };

  return (
    <button
      type={type}
      data-state={state}
      aria-disabled={busy || undefined}
      aria-busy={state === 'loading' || undefined}
      onClick={guard}
      className={cn(
        button({ variant, size }),
        busy && 'cursor-default active:scale-100',
        state === 'success' && (filled ? 'bg-success text-status-ink hover:bg-success' : 'text-success'),
        state === 'error' && 'animate-shake',
        state === 'error' && (filled ? 'bg-danger text-status-ink hover:bg-danger' : 'text-danger'),
        className,
      )}
      {...props}
    >
      <span className="grid overflow-clip py-1">
        <Layer shown={!busy} named={!busy || !labelFor(state, { loadingText, successText, errorText })} from="above">
          {Icon && <Icon {...glyph} className={moving} />}
          {children}
          {IconEnd && <IconEnd {...glyph} className={moving} />}
        </Layer>
        <Layer shown={state === 'loading'} named={state === 'loading'}>
          {state === 'loading' && (busyIcon ?? <LoaderCircle {...glyph} className="shrink-0 animate-spin" />)}
          {state !== 'loading' && loadingText && <span className="size-4" />}
          {loadingText}
        </Layer>
        {(successText || state === 'success') && (
          <Layer shown={state === 'success'} named={state === 'success'}>
            {state === 'success' ? (
              <SuccessCheck size={glyph.size} className="shrink-0 text-current [stroke-width:6]" />
            ) : (
              <span className="size-4" />
            )}
            {successText}
          </Layer>
        )}
        {(errorText || state === 'error') && (
          <Layer shown={state === 'error'} named={state === 'error'}>
            <CircleAlert {...glyph} className="shrink-0" />
            {errorText}
          </Layer>
        )}
      </span>
    </button>
  );
}

function labelFor(state: ButtonState, text: Pick<ActionProps, 'loadingText' | 'successText' | 'errorText'>) {
  if (state === 'loading') return text.loadingText;
  if (state === 'success') return text.successText;
  return state === 'error' ? text.errorText : undefined;
}

interface LayerProps {
  shown: boolean;
  /** Whether this layer gives the button its accessible name. */
  named: boolean;
  from?: 'above' | 'below';
  children: ReactNode;
}

function Layer({ shown, named, from = 'below', children }: LayerProps) {
  return (
    <span
      aria-hidden={!named || undefined}
      className={cn(
        'col-start-1 row-start-1 inline-flex items-center justify-center gap-2 transition-[opacity,translate] duration-250 ease-out-expo',
        !shown && 'opacity-0',
        !shown && (from === 'above' ? '-translate-y-3' : 'translate-y-3'),
      )}
    >
      {children}
    </span>
  );
}
