import { Archive, Ellipsis, Pencil, RotateCcw, SkipForward } from 'lucide-react';
import { useState } from 'react';
import { StatusText } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { Progress } from '@/components/ui/Progress';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useEntries } from '@/features/ledger/entry-context';
import { useLedgerWrite } from '@/features/ledger/queries';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import { planningApi, type MonthItem, type PlanItem } from './api';
import { isBill, settleDraft, statusOf } from './plan';

interface PlanSectionProps {
  title: string;
  items: MonthItem[];
  /** Planned against real. Left out where nothing is counted. */
  side?: { planned: number; settled: number };
  /** The word for settled money. */
  done?: string;
  onEdit: (item: PlanItem) => void;
}

export function PlanSection({ title, items, side, done, onEdit }: PlanSectionProps) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title}>
      <div className="px-4 pb-3 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="font-semibold">{title}</h3>
          {side && (
            <p className="text-[13px] text-muted tabular-nums">
              <span className="font-medium text-ink">{moneyText(side.settled)}</span> {done} of {moneyText(side.planned)}
            </p>
          )}
        </div>
        {side && <Progress label={`${title} ${done}`} value={side.planned > 0 ? Math.min(1, side.settled / side.planned) : 0} className="mt-3" />}
      </div>
      <ul className="mb-8 divide-y divide-line border-y border-line">
        {items.map((item) => (
          <PlanRow key={item.id} item={item} onEdit={() => onEdit(item)} />
        ))}
      </ul>
    </section>
  );
}

function PlanRow({ item, onEdit }: { item: MonthItem; onEdit: () => void }) {
  const { add } = useEntries();
  const { status, due_on, expected, actual, difference, period } = item.month;
  const [archiving, setArchiving] = useState(false);
  const change = useLedgerWrite((write: () => Promise<PlanItem>) => write());
  const run = (write: () => Promise<PlanItem>) => change.mutate(write, { onError: (error) => void toast.error(messageFor(error)) });
  const isOpen = status !== 'done' && status !== 'skipped';
  const { label, tone } = statusOf(item);
  return (
    <li className="flex min-h-[72px] items-center gap-2 py-3 pr-1 pl-4 sm:gap-3 sm:pr-3 sm:pl-6">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{item.title}</p>
        <p className="text-[13px] text-muted">
          {formatDay(due_on, 'en-GB', { day: 'numeric', month: 'short' })} <StatusText status={status} label={label} tone={tone} className="ml-1.5" />
        </p>
      </div>
      <div className="text-right tabular-nums">
        <p className={cn('font-semibold', status === 'skipped' && 'text-muted line-through')}>{moneyText(actual ?? expected)}</p>
        {difference ? (
          <p className="text-[13px] text-muted">
            {moneyText(Math.abs(difference))} {difference < 0 ? 'less' : 'more'} than {moneyText(expected)}
          </p>
        ) : null}
      </div>
      {isOpen && (
        <Button className="h-10 px-3 sm:h-9" aria-label={`${isBill(item) ? 'Pay' : 'Record'} ${item.title}`} onClick={() => add(settleDraft(item))}>
          {isBill(item) ? 'Pay' : 'Record'}
        </Button>
      )}
      <Menu trigger={<IconButton icon={Ellipsis} label={`More for ${item.title}`} loading={change.isPending} />}>
        {isOpen && (
          <MenuItem icon={SkipForward} onSelect={() => run(() => planningApi.skip(item.id, period))}>
            Skip this month
          </MenuItem>
        )}
        {status === 'skipped' && (
          <MenuItem icon={RotateCcw} onSelect={() => run(() => planningApi.restore(item.id, period))}>
            Do not skip
          </MenuItem>
        )}
        <MenuItem icon={Pencil} onSelect={onEdit}>
          Change
        </MenuItem>
        {!item.archived_at && (
          <MenuItem icon={Archive} danger onSelect={() => setArchiving(true)}>
            Archive
          </MenuItem>
        )}
      </Menu>
      <ConfirmDialog
        open={archiving}
        onOpenChange={setArchiving}
        title={`Archive ${item.title}?`}
        confirmText="Archive"
        loadingText="Archiving"
        successText="Archived"
        onConfirm={() => change.mutateAsync(() => planningApi.change(item.id, { archived: true }))}
      >
        It leaves every month that is not finished. Finished months stay, and you can restore it.
      </ConfirmDialog>
    </li>
  );
}
