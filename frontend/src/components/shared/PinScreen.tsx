import { Delete } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SuccessMoment } from '@/components/motion/SuccessMoment';
import { BrandMark } from '@/components/shared/BrandMark';
import { cn } from '@/lib/cn';
import { haptic } from '@/lib/haptic';

const LENGTH = 4;

interface PinScreenProps {
  title: string;
  children?: ReactNode;
  /** Runs with four digits. A rejection shows its message and clears them. */
  onPin?: (pin: string) => Promise<void>;
  /** Shown until the next digit. */
  message?: string;
  /** Under the boxes: links and the fingerprint or face. */
  extra?: ReactNode;
  /** Lies over the page that opened it. */
  over?: boolean;
  /** Replaces everything once it worked. */
  success?: { title: string; text?: string };
  /** A tap beside the controls. The same action has a button of its own. */
  onTap?: () => void;
}

/** Four boxes with a keypad of their own, so no keyboard slides over them. Without `onPin` there is no keypad. */
export function PinScreen({ title, children, onPin, message, extra, over = false, success, onTap }: PinScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [title]);

  const press = async (key: string) => {
    if (!onPin || busy || success) return;
    if (key === 'Backspace') return setPin(pin.slice(0, -1));
    if (!/^\d$/.test(key)) return;
    setError(undefined);
    const next = pin + key;
    setPin(next);
    if (next.length < LENGTH) return;
    setBusy(true);
    try {
      await onPin(next);
    } catch (cause) {
      haptic.wrong();
      setError(cause instanceof Error ? cause.message : 'It did not work. Try again.');
    } finally {
      setPin('');
      setBusy(false);
    }
  };

  const latest = useRef(press);
  useEffect(() => {
    latest.current = press;
  });
  useEffect(() => {
    const type = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey && !event.altKey) void latest.current(event.key);
    };
    window.addEventListener('keydown', type);
    return () => window.removeEventListener('keydown', type);
  }, []);

  const problem = pin === '' ? (error ?? message) : undefined;
  const key = 'h-16 rounded-2xl text-2xl font-medium tabular-nums touch-manipulation select-none transition-[background-color,scale] duration-100 active:scale-95 motion-reduce:active:scale-100 [@media(min-height:721px)_and_(max-height:800px)]:h-14 [@media(max-height:720px)]:h-12';
  const screen = (
    <div className="relative mx-auto flex min-h-dvh w-full flex-col lg:max-w-md lg:justify-center">
      {success && <SuccessMoment title={success.title}>{success.text}</SuccessMoment>}
      <div
        role="presentation"
        onClick={(event) => !(event.target as HTMLElement).closest('button') && onTap?.()}
        className="flex flex-1 flex-col items-center justify-center px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-5 text-center lg:flex-none"
      >
        <BrandMark className="size-14 [@media(max-height:720px)]:size-10" />
        <h1 ref={heading} tabIndex={-1} className="mt-5 text-2xl font-semibold tracking-tight text-accent outline-none [@media(max-height:720px)]:mt-3">
          {title}
        </h1>
        <div className="mt-1.5 max-w-xs text-[15px] leading-6">{children}</div>
        {onPin && (
          <>
            <div role="group" aria-label="PIN" className={cn('mt-6 flex gap-3', problem && 'animate-shake')}>
              {Array.from({ length: LENGTH }, (_, index) => {
                const current = index === pin.length;
                return (
                  <span
                    key={index}
                    aria-hidden
                    className={cn(
                      'grid size-16 place-items-center rounded-2xl border-2 transition-colors duration-150 [@media(max-height:720px)]:size-14',
                      current ? 'border-accent bg-accent/10' : 'border-transparent bg-sunken',
                    )}
                  >
                    {index < pin.length && <span className={cn('size-3.5 animate-step rounded-full bg-ink', busy && 'animate-pulse')} />}
                    {current && <span className="h-7 w-0.5 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />}
                  </span>
                );
              })}
              <span role="status" className="sr-only">
                {busy ? 'Checking' : `${pin.length} of ${LENGTH} digits`}
              </span>
            </div>
            <p role={problem ? 'alert' : undefined} className="mt-3 min-h-5 text-sm text-danger">
              {problem}
            </p>
          </>
        )}
        {!onPin && message && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {message}
          </p>
        )}
        {extra}
      </div>
      {onPin && (
        <div className="grid grid-cols-3 gap-2 bg-sunken p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:rounded-3xl lg:p-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0'].map((digit) =>
            digit ? (
              <button key={digit} type="button" onClick={() => void press(digit)} className={cn(key, 'bg-surface shadow-quiet active:bg-field')}>
                {digit}
              </button>
            ) : (
              <span key="none" />
            ),
          )}
          <button type="button" aria-label="Delete" onClick={() => void press('Backspace')} className={cn(key, 'grid place-items-center')}>
            <Delete aria-hidden size={26} strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
  if (!over) return <main className="bg-surface text-ink">{screen}</main>;
  return createPortal(
    <div role="dialog" aria-modal aria-label={title} className="fixed inset-0 z-50 animate-fade-in overflow-y-auto bg-surface text-ink">
      {screen}
    </div>,
    document.body,
  );
}
