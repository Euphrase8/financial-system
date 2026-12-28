import { CalendarCheck, ReceiptText, Settings, Wallet } from 'lucide-react';
import { Navigate, Outlet } from 'react-router-dom';
import { MoneyShell } from '@/components/shell/MoneyShell';
import type { NavArea } from '@/components/shell/navigation';
import { useMe } from '@/features/identity/queries';
import { useEntries } from '@/features/ledger/entry-context';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { productName } from './product';

/** Only areas that exist. Each module adds its own. */
const areas: NavArea[] = [
  { label: 'Accounts', icon: Wallet, to: '/accounts' },
  { label: 'Activity', icon: ReceiptText, to: '/activity' },
  { label: 'Plan', icon: CalendarCheck, to: '/plan' },
  { label: 'Settings', icon: Settings, to: '/settings' },
];

export function SignedIn() {
  if (!useMe().setup_completed_at) return <Navigate to="/setup" replace />;
  return (
    <EntryProvider>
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
