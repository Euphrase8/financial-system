import { CalendarCheck, FileText, House, Landmark, ReceiptText, Settings, Wallet } from 'lucide-react';
import { Navigate, Outlet } from 'react-router-dom';
import { MoneyShell } from '@/components/shell/MoneyShell';
import type { NavArea } from '@/components/shell/navigation';
import { useMe } from '@/features/identity/queries';
import { useEntries } from '@/features/ledger/entry-context';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { useRules } from '@/features/wealth/queries';
import { distribute } from '@/features/wealth/wealth';
import { useAmountsHidden } from '@/lib/privacy';
import { productName } from './product';

/** Only areas that exist. Each module adds its own. */
const areas: NavArea[] = [
  { label: 'Home', icon: House, to: '/' },
  { label: 'Accounts', icon: Wallet, to: '/accounts', inBar: false },
  { label: 'Activity', icon: ReceiptText, to: '/activity', pages: [{ label: 'Messages', to: '/capture' }] },
  { label: 'Plan', icon: CalendarCheck, to: '/plan' },
  { label: 'Wealth', icon: Landmark, to: '/wealth' },
  { label: 'Statements', icon: FileText, to: '/statements', inBar: false },
  { label: 'Settings', icon: Settings, to: '/settings', inBar: false },
];

export function SignedIn() {
  if (!useMe().setup_completed_at) return <Navigate to="/setup" replace />;
  return <Ready />;
}

function Ready() {
  const rules = useRules().data;
  return (
    <EntryProvider propose={(amount, kind) => distribute(amount, rules?.[kind] ?? [])}>
      <Frame />
    </EntryProvider>
  );
}

function Frame() {
  const { add } = useEntries();
  const hidden = useAmountsHidden();
  return (
    <MoneyShell areas={areas} name={productName} onAdd={() => add()}>
      {/* Amounts are plain text, so the page is written again when they hide. */}
      <Outlet key={String(hidden)} />
    </MoneyShell>
  );
}
