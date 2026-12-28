import { ChevronRight, HandCoins, PiggyBank, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { StatusText } from '@/components/shared/StatusText';
import { Progress } from '@/components/ui/Progress';
import { useMe } from '@/features/identity/queries';
import { today } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import type { Debt, Goal, Investment } from './api';
import { dayText, investmentKinds, isReached } from './wealth';

interface SectionProps<T> {
  title: string;
  total?: number;
  items: T[];
  row: (item: T) => ReactNode;
}

/** Open ones first. Archived ones follow under their own small title. */
export function Section<T extends { archived_at: string | null }>({ title, total, items, row }: SectionProps<T>) {
  if (items.length === 0) return null;
  const open = items.filter(({ archived_at }) => !archived_at);
  const archived = items.filter(({ archived_at }) => archived_at);
  return (
    <section aria-label={title} className="pb-8">
      <div className="flex items-baseline justify-between gap-4 px-4 pb-3 sm:px-6">
        <h2 className="font-semibold">{title}</h2>
        {total !== undefined && total > 0 && <p className="text-muted tabular-nums">{moneyText(total)}</p>}
      </div>
      {open.length > 0 && <ul className="divide-y divide-line border-y border-line">{open.map(row)}</ul>}
      {archived.length > 0 && (
        <>
          <h3 className="px-4 pt-5 pb-3 text-[13px] font-medium text-muted sm:px-6">Archived</h3>
          <ul className="divide-y divide-line border-y border-line">{archived.map(row)}</ul>
        </>
      )}
    </section>
  );
}

interface RowProps {
  to: string;
  icon: LucideIcon;
  title: string;
  detail: ReactNode;
  figure: number;
  /** Below the figure. */
  aside?: ReactNode;
  progress?: { label: string; value: number };
}

function Row({ to, icon: Icon, title, detail, figure, aside, progress }: RowProps) {
  return (
    <li>
      <Link to={to} className="group flex min-h-[72px] items-center gap-3 px-4 py-3 transition-colors hover:bg-sunken focus-visible:-outline-offset-2 sm:gap-4 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sunken text-muted">
          <Icon aria-hidden size={20} strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate font-medium">{title}</span>
            <span className="text-base font-semibold tabular-nums">{moneyText(figure)}</span>
          </span>
          <span className="flex items-baseline justify-between gap-3 text-[13px] text-muted">
            <span className="truncate">{detail}</span>
            <span className="shrink-0 tabular-nums">{aside}</span>
          </span>
          {progress && <Progress {...progress} className="mt-2" />}
        </span>
        <ChevronRight aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

export function GoalRow({ goal }: { goal: Goal }) {
  const { id, name, target, held, finish_on, accounts } = goal;
  const where = accounts.map((account) => account.name).join(', ') || 'Nothing set aside yet';
  return (
    <Row
      to={`/wealth/goals/${id}`}
      icon={PiggyBank}
      title={name}
      figure={held}
      detail={isReached(goal) ? <StatusText status="reached" label="Reached" tone="success" /> : finish_on ? `Expected ${dayText(finish_on)}` : where}
      aside={target !== null && `of ${moneyText(target)}`}
      progress={target !== null ? { label: `${name} reached`, value: Math.min(1, held / target) } : undefined}
    />
  );
}

export function InvestmentRow({ investment: { id, title, kind, value, paid_in, target } }: { investment: Investment }) {
  return (
    <Row
      to={`/wealth/investments/${id}`}
      icon={investmentKinds[kind].icon}
      title={title}
      figure={value}
      detail={investmentKinds[kind].label}
      aside={`${moneyText(paid_in)} paid in`}
      progress={target !== null ? { label: `${title} paid`, value: Math.min(1, paid_in / target) } : undefined}
    />
  );
}

export function DebtRow({ debt: { id, person, direction, due_on, outstanding, repaid } }: { debt: Debt }) {
  const { time_zone } = useMe();
  const late = due_on !== null && outstanding > 0 && due_on < today(time_zone);
  const side = direction === 'lent' ? 'Owes you' : 'You owe';
  return (
    <Row
      to={`/wealth/debts/${id}`}
      icon={HandCoins}
      title={person}
      figure={outstanding}
      detail={
        outstanding === 0 ? (
          <StatusText status="repaid" label="Repaid" tone="success" />
        ) : (
          <>
            {side}
            {due_on && (late ? <StatusText status="late" label={`Late since ${dayText(due_on)}`} tone="danger" className="ml-2" /> : ` by ${dayText(due_on)}`)}
          </>
        )
      }
      aside={outstanding > 0 && repaid > 0 && `${moneyText(repaid)} repaid`}
    />
  );
}
