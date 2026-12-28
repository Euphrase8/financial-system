import { Check, ChevronLeft, X } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useRowMotion } from '@/components/motion/use-row-motion';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { Avatar } from '@/components/ui/Avatar';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Textarea';
import { useAction } from '@/components/ui/use-action';
import { cn } from '@/lib/cn';
import type { Formatters } from '@/lib/format';

export interface Approval {
  id: string;
  /** "Purchase order 208". */
  title: string;
  requester: string;
  at: string;
  /** The one value that decides most cases, already formatted. */
  value?: string;
  /** Everything needed to decide without opening another page. */
  content: ReactNode;
}

interface ApprovalQueueProps {
  /** Waiting for this person, oldest first. */
  items: Approval[];
  onApprove: (item: Approval) => Promise<unknown>;
  onReject: (item: Approval, reason: string) => Promise<unknown>;
  /** Runs once the result has been seen. Remove the item from `items` here. */
  onDecided: (item: Approval) => void;
  format: Formatters;
}

/** Decide one after another. The next item opens by itself. */
export function ApprovalQueue({ items, onApprove, onReject, onDecided, format }: ApprovalQueueProps) {
  const list = useRef<HTMLUListElement>(null);
  const [openId, setOpenId] = useState<string>();
  /** Phones show the list or one item, not both. */
  const [reading, setReading] = useState(false);
  useRowMotion(list, items.map(({ id }) => id).join('|'));

  if (items.length === 0) {
    return (
      <div className="grid animate-step justify-items-center gap-4 px-4 py-24 text-center">
        <SuccessCheck size={48} className="[stroke-width:3]" />
        <p className="text-muted">Nothing is waiting for you</p>
      </div>
    );
  }

  const index = Math.max(0, items.findIndex(({ id }) => id === openId));
  const item = items[index];
  if (!item) return null;

  const decided = () => {
    setOpenId((items[index + 1] ?? items[index - 1])?.id);
    setReading(false);
    onDecided(item);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const next = { ArrowDown: index + 1, ArrowUp: index - 1 }[event.key];
    const target = next === undefined ? undefined : items[next];
    if (!target) return;
    event.preventDefault();
    setOpenId(target.id);
    list.current?.querySelector<HTMLElement>(`[data-row="${target.id}"] button`)?.focus();
  };

  return (
    <div className="md:grid md:min-h-[calc(100dvh-3.5rem)] md:grid-cols-[300px_minmax(0,1fr)]">
      <ul
        ref={list}
        aria-label="Waiting for approval"
        className={cn('border-line md:border-r', reading && 'max-md:hidden')}
      >
        {items.map((one) => (
          <li key={one.id} data-row={one.id}>
            <button
              type="button"
              aria-current={one.id === item.id ? 'true' : undefined}
              onKeyDown={onKeyDown}
              onClick={() => {
                setOpenId(one.id);
                setReading(true);
              }}
              className="relative grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 border-b border-line px-4 py-3 text-left transition-colors before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:scale-y-0 before:bg-accent before:transition-transform before:duration-250 before:ease-out-expo hover:bg-sunken focus-visible:-outline-offset-2 sm:px-6 md:aria-[current=true]:bg-sunken md:aria-[current=true]:before:scale-y-100"
            >
              <span className="truncate font-medium">{one.title}</span>
              <span className="tabular-nums">{one.value}</span>
              <span className="truncate text-[13px] text-muted">{one.requester}</span>
              <time dateTime={one.at} className="text-right text-xs leading-5 text-muted">
                {format.ago(one.at)}
              </time>
            </button>
          </li>
        ))}
      </ul>
      <section aria-label={item.title} className={cn('min-w-0', !reading && 'max-md:hidden')}>
        <button
          type="button"
          onClick={() => setReading(false)}
          className="flex h-11 items-center gap-1 px-4 text-[13px] text-muted hover:text-ink md:hidden"
        >
          <ChevronLeft aria-hidden size={16} strokeWidth={1.75} />
          All approvals
        </button>
        <Decision
          key={item.id}
          item={item}
          format={format}
          onApprove={() => onApprove(item)}
          onReject={(reason) => onReject(item, reason)}
          onDone={decided}
        />
      </section>
    </div>
  );
}

interface DecisionProps {
  item: Approval;
  format: Formatters;
  onApprove: () => Promise<unknown>;
  onReject: (reason: string) => Promise<unknown>;
  onDone: () => void;
}

function Decision({ item, format, onApprove, onReject, onDone }: DecisionProps) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string>();
  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : 'The decision was not saved. Try again.');
  const reject = useAction(() => onReject(reason.trim()), { onError, onDone, holdMs: 700 });

  return (
    <div className="animate-step px-4 pb-6 sm:px-6 md:pt-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{item.title}</h2>
          <p className="mt-1.5 flex items-center gap-2 text-[13px] text-muted">
            <Avatar name={item.requester} size="sm" />
            {item.requester}, {format.dateTime(item.at)}
          </p>
        </div>
        {item.value && <p className="text-2xl font-semibold tracking-tight tabular-nums">{item.value}</p>}
      </div>
      <div className="mt-6">{item.content}</div>
      {error && (
        <p role="alert" className="mt-4 text-danger">
          {error}
        </p>
      )}
      <div className="sticky bottom-0 mt-6 border-t border-line bg-canvas py-4">
        {rejecting ? (
          <form
            noValidate
            className="animate-step"
            onSubmit={(event) => {
              event.preventDefault();
              setMissing(!reason.trim());
              if (reason.trim()) void reject.run();
            }}
          >
            <FormField
              label="Reason"
              hint={`${item.requester} will see this`}
              error={missing ? 'Write a reason, so they know what to change' : undefined}
            >
              {(control) => (
                <Textarea
                  {...control}
                  ref={(element) => {
                    if (element && !reason) element.focus();
                  }}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              )}
            </FormField>
            <div className="mt-3 flex justify-end gap-2">
              <Button onClick={() => setRejecting(false)}>Back</Button>
              <Button type="submit" variant="destructive" state={reject.state} loadingText="Rejecting" successText="Rejected">
                Reject
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex justify-end gap-2 max-sm:*:flex-1">
            <Button variant="danger" icon={X} iconMotion="turn" onClick={() => setRejecting(true)}>
              Reject
            </Button>
            <ActionButton
              variant="positive"
              icon={Check}
              iconMotion="grow"
              loadingText="Approving"
              successText="Approved"
              action={onApprove}
              onError={onError}
              onDone={onDone}
              holdMs={700}
            >
              Approve
            </ActionButton>
          </div>
        )}
      </div>
    </div>
  );
}
