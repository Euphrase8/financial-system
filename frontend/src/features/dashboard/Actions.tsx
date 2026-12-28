import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarCheck, ChartSpline, FileText, HandCoins, LayoutGrid, MessageSquareText, PiggyBank, ScanLine, Settings, ShoppingBag, Sprout, Wallet, type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Row, RowList } from '@/components/ui/RowList';
import { useEntries } from '@/features/ledger/entry-context';
import { cn } from '@/lib/cn';

interface Action {
  label: string;
  icon: LucideIcon;
  tone: string;
  to?: string;
  add?: 'expense' | 'income' | 'transfer';
}

/** What people do most. The rest is one press further. */
const first: Action[] = [
  { label: 'Spend', icon: ArrowUpRight, tone: 'text-danger', add: 'expense' },
  { label: 'Receive', icon: ArrowDownLeft, tone: 'text-success', add: 'income' },
  { label: 'Transfer', icon: ArrowLeftRight, tone: 'text-chart-1', add: 'transfer' },
  { label: 'Can I buy?', icon: ShoppingBag, tone: 'text-chart-3', to: '/plan/buy' },
  { label: 'Messages', icon: MessageSquareText, tone: 'text-chart-2', to: '/capture' },
  { label: 'Receipt', icon: ScanLine, tone: 'text-chart-1', to: '/receipt' },
  { label: 'Statements', icon: FileText, tone: 'text-chart-4', to: '/statements' },
];
const more: Action[] = [
  { label: 'Accounts', icon: Wallet, tone: 'text-chart-2', to: '/accounts' },
  { label: 'Plan and bills', icon: CalendarCheck, tone: 'text-chart-3', to: '/plan' },
  { label: 'Investments', icon: Sprout, tone: 'text-success', to: '/wealth?view=investments' },
  { label: 'Debts', icon: HandCoins, tone: 'text-danger', to: '/wealth?view=debts' },
  { label: 'Akiba', icon: PiggyBank, tone: 'text-chart-4', to: '/wealth?view=akiba' },
  { label: 'Charts', icon: ChartSpline, tone: 'text-chart-4', to: '/?view=charts' },
  { label: 'Settings', icon: Settings, tone: 'text-muted', to: '/settings' },
];

export function Actions({ waiting }: { /** Messages that need an answer. */ waiting: number }) {
  const [all, setAll] = useState(false);
  const navigate = useNavigate();
  const { add } = useEntries();
  const run = (action: Action) => {
    setAll(false);
    if (action.add) add({ type: action.add });
    else if (action.to) void navigate(action.to);
  };
  return (
    <section aria-label="Actions" className="px-1 py-3">
      <ul className="grid grid-cols-4 gap-y-2">
        {first.map((action) => (
          <Tile key={action.label} {...action} badge={action.to === '/capture' ? waiting : 0} onClick={() => run(action)} />
        ))}
        <Tile label="More" icon={LayoutGrid} tone="text-muted" onClick={() => setAll(true)} />
      </ul>
      <BottomSheet open={all} onOpenChange={setAll} title="Everything you can do">
        <RowList>
          {[...first, ...more].map((action) => (
            <Row key={action.label} icon={action.icon} tone={action.tone} label={action.label} onClick={() => run(action)} />
          ))}
        </RowList>
      </BottomSheet>
    </section>
  );
}

function Tile({ label, icon: Icon, tone, badge = 0, onClick }: Pick<Action, 'label' | 'icon' | 'tone'> & { badge?: number; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group flex w-full flex-col items-center gap-1.5 rounded-lg py-1 text-xs font-medium">
        <span className={cn('relative grid size-11 place-items-center rounded-lg transition-[scale] duration-150 ease-out group-active:scale-90 motion-reduce:group-active:scale-100', tone)}>
          {/* A tint of the color of the icon. */}
          <span aria-hidden className="absolute inset-0 rounded-lg bg-current opacity-10" />
          <Icon aria-hidden size={21} strokeWidth={1.75} />
          {badge > 0 && <Badge count={badge} className="absolute -top-1.5 -right-1.5" />}
        </span>
        <span className="max-w-full truncate px-0.5">{label}</span>
      </button>
    </li>
  );
}

export function Badge({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn('grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-semibold text-status-ink tabular-nums', className)}>
      {count > 99 ? '99+' : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}
