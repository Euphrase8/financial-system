import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { beside } from '@/components/shared/use-opened';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { lineIcons, type LineIcon } from '@/components/ui/line-icons';
import { Row, RowList } from '@/components/ui/RowList';
import { useEntries } from '@/features/ledger/entry-context';
import { cn } from '@/lib/cn';

interface Action {
  label: string;
  icon: LineIcon;
  to?: string;
  add?: 'expense' | 'income' | 'transfer';
}

/** What people do most. The rest is one press further. */
const first: Action[] = [
  { label: 'Spend', icon: lineIcons.spend, add: 'expense' },
  { label: 'Receive', icon: lineIcons.receive, add: 'income' },
  { label: 'Transfer', icon: lineIcons.transfer, add: 'transfer' },
  { label: 'Can I buy?', icon: lineIcons.buy, to: '/plan/buy' },
  { label: 'Messages', icon: lineIcons.messages, to: '/capture' },
  { label: 'Receipt', icon: lineIcons.receipt, to: '/receipt' },
  { label: 'Statements', icon: lineIcons.statements, to: '/statements' },
];
const more: Action[] = [
  { label: 'Accounts', icon: lineIcons.accounts, to: '/accounts' },
  { label: 'Plan and bills', icon: lineIcons.plan, to: '/plan' },
  { label: 'Investments', icon: lineIcons.investments, to: '/wealth?view=investments' },
  { label: 'Debts', icon: lineIcons.debts, to: '/wealth?view=debts' },
  { label: 'Akiba', icon: lineIcons.akiba, to: '/wealth?view=akiba' },
  { label: 'Charts', icon: lineIcons.charts, to: '/?view=charts' },
  { label: 'Settings', icon: lineIcons.settings, to: '/settings' },
];

export function Actions({ waiting }: { /** Messages that need an answer. */ waiting: number }) {
  const [all, setAll] = useState(false);
  const navigate = useNavigate();
  const { add } = useEntries();
  const run = (action: Action) => {
    setAll(false);
    if (action.add) add({ type: action.add });
    else if (action.to) void navigate(action.to, beside);
  };
  return (
    <section aria-label="Actions" className="px-2 py-1.5">
      <ul className="grid grid-cols-4">
        {first.map((action) => (
          <Tile key={action.label} {...action} badge={action.to === '/capture' ? waiting : 0} onClick={() => run(action)} />
        ))}
        <Tile label="More" icon={lineIcons.more} onClick={() => setAll(true)} />
      </ul>
      <BottomSheet open={all} onOpenChange={setAll} title="Everything you can do">
        <RowList>
          {[...first, ...more].map((action) => (
            <Row key={action.label} icon={action.icon} label={action.label} onClick={() => run(action)} />
          ))}
        </RowList>
      </BottomSheet>
    </section>
  );
}

function Tile({ label, icon: Icon, badge = 0, onClick }: Pick<Action, 'label' | 'icon'> & { badge?: number; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group flex w-full flex-col items-center gap-2.5 rounded-lg py-3 text-[13px] font-medium transition-colors duration-150 active:bg-sunken">
        <span className="relative transition-[scale] duration-150 ease-out group-active:scale-90 motion-reduce:group-active:scale-100">
          <Icon size={30} />
          {badge > 0 && <Badge count={badge} className="absolute -top-2 -right-3" />}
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
