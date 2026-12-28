import { CalendarCheck, Landmark, ReceiptText, Settings, Wallet } from 'lucide-react';
import { Navigate, Outlet } from 'react-router-dom';
import { MoneyShell } from '@/components/shell/MoneyShell';
import type { NavArea } from '@/components/shell/navigation';
import { useMe } from '@/features/identity/queries';
import { useEntries } from '@/features/ledger/entry-context';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { useRules } from '@/features/wealth/queries';
import { distribute } from '@/features/wealth/wealth';
import { productName } from './product';

/** Only areas that exist. Each module adds its own. */
const areas: NavArea[] = [
  { label: 'Accounts', icon: Wallet, to: '/accounts' },
  { label: 'Activity', icon: ReceiptText, to: '/activity' },
  { label: 'Plan', icon: CalendarCheck, to: '/plan' },
  { label: 'Wealth', icon: Landmark, to: '/wealth' },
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
  return (
    <MoneyShell areas={areas} name={productName} onAdd={() => add()}>
      <Outlet />
    </MoneyShell>
  );
}
