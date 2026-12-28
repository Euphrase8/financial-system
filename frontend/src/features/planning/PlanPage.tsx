import { Banknote, CalendarPlus, ChevronLeft, ChevronRight, HandCoins, Plus, ReceiptText } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { useOpenedBeside } from '@/components/shared/use-opened';
import { useParts } from '@/components/shared/PageParts';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { HeaderAction } from '@/components/ui/HeaderAction';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { useMe } from '@/features/identity/queries';
import { cn } from '@/lib/cn';
import { today } from '@/lib/dates';
import { newId } from '@/lib/id';
import { moneyText } from '@/lib/money';
import type { Month, MonthItem, PlanItem, PlanKind } from './api';
import { ArchivedItems } from './ArchivedItems';
import { DailyUse } from './DailyUse';
import { isBill, isMonth, isPossible, monthName, moveMonth, totals } from './plan';
import { PlanForm } from './PlanForm';
import { PlanSection } from './PlanSection';
import { useMonth } from './queries';

type Form = { kind: PlanKind; clientId: string; item?: PlanItem };

interface PlanPageProps {
  /** Below daily use, from the module that predicts. */
  aside?: ReactNode;
  /** Beside the New button. */
  tools?: ReactNode;
}

export function PlanPage({ aside, tools }: PlanPageProps) {
  const opened = useOpenedBeside();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const now = today(me.time_zone).slice(0, 7);
  const asked = params.get('month');
  const month = isMonth(asked) ? asked : now;
  const { data, error, refetch } = useMonth(month);
  const [form, setForm] = useState<Form>();
  const [formOpen, setFormOpen] = useState(false);
  const open = (next: Omit<Form, 'clientId'>) => {
    setForm({ ...next, clientId: newId() });
    setFormOpen(true);
  };
  const { bar, only } = useParts([{ value: 'month', label: 'Month' }, { value: 'daily', label: 'Daily use' }], 'month');
  const go = (next: Month) => setParams(next === now ? {} : { month: next }, { replace: true });
  const edit = (item: PlanItem) => open({ kind: item.kind, item });

  return (
    <>
      <PageHeader
        title="Plan"
        back={opened ? undefined : null}
        actions={
          <>
            {tools}
            <Menu trigger={<HeaderAction icon={Plus} iconMotion="turn">New</HeaderAction>}>
              <MenuItem icon={ReceiptText} onSelect={() => open({ kind: 'bill' })}>Purchase or bill</MenuItem>
              <MenuItem icon={Banknote} onSelect={() => open({ kind: 'salary' })}>Salary</MenuItem>
              <MenuItem icon={HandCoins} onSelect={() => open({ kind: 'income' })}>Other income</MenuItem>
            </Menu>
          </>
        }
      />
      {bar}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:divide-x lg:divide-line">
        <div className={only('month')}>
          <div className="flex items-center gap-1 px-2 pt-4 sm:px-4">
            <IconButton icon={ChevronLeft} label="Earlier month" onClick={() => go(moveMonth(month, -1))} />
            <h2 aria-live="polite" className="min-w-36 text-center font-medium">{monthName(month)}</h2>
            <IconButton icon={ChevronRight} label="Later month" onClick={() => go(moveMonth(month, 1))} />
            {month !== now && (
              <Button variant="ghost" className="ml-auto text-accent" onClick={() => go(now)}>
                This month
              </Button>
            )}
          </div>
          {!data && !error && <LoadingState label="Loading the plan" rows={6} />}
          {!data && error && <ErrorState message={error.message} onRetry={() => void refetch()} />}
          {data && data.length === 0 && (
            <EmptyState
              art="reminder"
              title={`Nothing planned for ${monthName(month)}`}
              action={<Button icon={CalendarPlus} onClick={() => open({ kind: 'salary' })}>Add salary</Button>}
            />
          )}
          {data && data.length > 0 && <MonthPlan items={data} currency={me.currency} onEdit={edit} />}
          <ArchivedItems />
        </div>
        <div className={only('daily')}>
          <DailyUse />
          {aside}
        </div>
      </div>
      {form && <PlanForm key={form.clientId} {...form} open={formOpen} onOpenChange={setFormOpen} />}
    </>
  );
}

function MonthPlan({ items, currency, onEdit }: { items: MonthItem[]; currency: string; onEdit: (item: PlanItem) => void }) {
  const { income, bills, left } = totals(items);
  return (
    <div className="animate-fade-in">
      <section aria-label="Left after bills" className="px-4 pt-4 pb-8 sm:px-6">
        <p className="text-[13px] text-muted">Left after bills</p>
        <p className={cn('mt-2 text-[36px] leading-none font-semibold tracking-tight tabular-nums', left < 0 && 'text-danger')}>
          <span className="mr-2 text-base font-medium text-muted">{currency}</span>
          {moneyText(left)}
        </p>
      </section>
      <PlanSection title="Income" done="received" side={income} items={items.filter((item) => !isBill(item) && !isPossible(item))} onEdit={onEdit} />
      <PlanSection title="Purchases and bills" done="paid" side={bills} items={items.filter(isBill)} onEdit={onEdit} />
      <PlanSection title="Possible income, not counted" items={items.filter(isPossible)} onEdit={onEdit} />
    </div>
  );
}
