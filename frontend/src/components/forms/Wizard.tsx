import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/components/ui/use-action';
import { cn } from '@/lib/cn';

export interface Step {
  id: string;
  label: string;
  content: ReactNode;
  /** Shows its own field errors and answers whether the step is complete. */
  check?: () => boolean | Promise<boolean>;
}

interface WizardProps {
  /** Names the whole task: "New employee". */
  label: string;
  steps: Step[];
  finishText: string;
  loadingText: string;
  successText: string;
  onFinish: () => Promise<unknown>;
  onDone?: () => void;
}

/** A long form in three to six steps. The caller holds the answers, so going back loses nothing. */
export function Wizard({ label, steps, finishText, loadingText, successText, onFinish, onDone }: WizardProps) {
  const [at, setAt] = useState(0);
  const [reached, setReached] = useState(0);
  const [back, setBack] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const { state, run } = useAction(onFinish, {
    onDone,
    onError: (cause) => setError(cause instanceof Error ? cause.message : 'It was not saved. Try again.'),
  });

  useEffect(() => {
    // Screen readers hear the new step. The first one keeps the page's own focus.
    if (moved.current) heading.current?.focus();
    moved.current = true;
  }, [at]);

  const step = steps[at];
  if (!step) return null;
  const last = at === steps.length - 1;

  const go = (next: number) => {
    setBack(next < at);
    setAt(next);
    setReached(Math.max(reached, next));
    setError(undefined);
  };
  const advance = async () => {
    setChecking(true);
    const complete = (await step.check?.()) ?? true;
    setChecking(false);
    if (!complete) {
      // After the errors are on the page.
      requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (last) void run();
    else go(at + 1);
  };

  return (
    <div ref={root}>
      <nav aria-label={`${label} steps`}>
        <ol className="flex items-center gap-3 max-sm:hidden">
          {steps.map((one, index) => {
            const done = index < at || state === 'success';
            return (
              <Fragment key={one.id}>
                {index > 0 && (
                  <li aria-hidden className="h-px min-w-4 flex-1 bg-line">
                    <span
                      className={cn(
                        'block h-full origin-left scale-x-0 bg-accent transition-transform duration-500 ease-out-expo',
                        index <= at && 'scale-x-100',
                      )}
                    />
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    disabled={index > reached || state !== 'idle'}
                    aria-current={index === at ? 'step' : undefined}
                    onClick={() => index < at && go(index)}
                    className={cn(
                      'group/step flex h-9 items-center gap-2.5 text-[13px] text-muted transition-colors enabled:hover:text-ink',
                      index === at && 'font-medium text-ink',
                    )}
                  >
                    <StepMark number={index + 1} done={done} current={index === at} />
                    {one.label}
                    {done && <span className="sr-only">, done</span>}
                  </button>
                </li>
              </Fragment>
            );
          })}
        </ol>
        <div className="sm:hidden">
          <p className="text-[13px] text-muted">
            Step {at + 1} of {steps.length}
          </p>
          <div aria-hidden className="mt-2 flex gap-1">
            {steps.map((one, index) => (
              <span
                key={one.id}
                className={cn('h-1 flex-1 rounded-full bg-line transition-colors duration-300', index <= at && 'bg-accent')}
              />
            ))}
          </div>
        </div>
      </nav>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void advance();
        }}
        className="mt-8"
      >
        <div key={step.id} className={back ? 'animate-previous' : 'animate-next'}>
          <h2 ref={heading} tabIndex={-1} className="mb-6 text-base font-semibold outline-none">
            {step.label}
          </h2>
          {step.content}
        </div>
        {error && (
          <p role="alert" className="mt-6 text-danger">
            {error}
          </p>
        )}
        <div className="mt-8 flex items-center justify-between gap-2 border-t border-line pt-6">
          {at > 0 ? (
            <Button variant="ghost" icon={ArrowLeft} iconMotion="back" disabled={state !== 'idle'} onClick={() => go(at - 1)}>
              Back
            </Button>
          ) : (
            <span />
          )}
          {last ? (
            <Button key="finish" type="submit" variant="primary" state={state} loadingText={loadingText} successText={successText}>
              {finishText}
            </Button>
          ) : (
            <Button key="next" type="submit" variant="primary" loading={checking} iconEnd={ArrowRight} iconMotion="forward">
              Continue
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function StepMark({ number, done, current }: { number: number; done: boolean; current: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-6 place-items-center rounded-full border border-control text-xs tabular-nums transition-colors duration-300',
        current && 'border-accent text-accent',
        done && 'border-accent bg-accent text-accent-ink',
      )}
    >
      {done ? (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-4">
          <path d="M4 8.5l2.75 2.75L12 5.5" pathLength={1} strokeDasharray={1} className="animate-draw" />
        </svg>
      ) : (
        number
      )}
    </span>
  );
}
